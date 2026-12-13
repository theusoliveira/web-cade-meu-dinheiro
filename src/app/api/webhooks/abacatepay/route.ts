import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { invalidatePlanCache } from "@/lib/server/plan";
import {
  cycleFromFrequency,
  isSandbox,
  verifyWebhookSecret,
  verifyWebhookSignature,
} from "@/lib/server/abacatepay";
import { cycleMonths, type BillingCycle } from "@/lib/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** Soma meses sem estourar o fim do mês (31/jan + 1 mês = 28/fev). */
function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

// Motivos de cancelamento que cortam o acesso na hora (os demais mantêm até o fim do período pago).
const IMMEDIATE_CANCEL = [/dispute/i, /reembolso/i, /conta encerrada/i, /authorization_refused/i];

async function findUser(data: Obj): Promise<{ userId: string; cycle: BillingCycle | null } | null> {
  const db = getDb();
  const checkout = obj(data.checkout);
  const sub = obj(data.subscription);
  const externalId = str(checkout.externalId);
  if (externalId) {
    const r = await db(`SELECT user_id, cycle FROM public.subscription_checkouts WHERE external_id = $1 LIMIT 1`, [externalId]);
    if (r[0]) return { userId: r[0].user_id as string, cycle: r[0].cycle as BillingCycle };
  }
  const subId = str(sub.id);
  if (subId) {
    const r = await db(`SELECT user_id, cycle FROM public.subscriptions WHERE provider_subscription_id = $1 LIMIT 1`, [subId]);
    if (r[0]) return { userId: r[0].user_id as string, cycle: (r[0].cycle as BillingCycle | null) ?? null };
  }
  return null;
}

/** Pagamento confirmado (primeiro ou renovação): estende o período a partir do fim anterior, se estava em dia. */
async function handlePaid(data: Obj): Promise<void> {
  const found = await findUser(data);
  if (!found) {
    console.warn("abacatepay webhook: usuário não encontrado para o pagamento");
    return;
  }
  const sub = obj(data.subscription);
  const payment = obj(data.payment);
  const cycle = cycleFromFrequency(sub.frequency) ?? found.cycle;
  if (!cycle) {
    console.warn("abacatepay webhook: ciclo desconhecido");
    return;
  }

  const paidAtRaw = str(payment.updatedAt) ?? str(payment.createdAt);
  const paidAt = paidAtRaw && !Number.isNaN(Date.parse(paidAtRaw)) ? new Date(paidAtRaw) : new Date();

  const db = getDb();
  const cur = await db(`SELECT status, current_period_end FROM public.subscriptions WHERE user_id = $1 LIMIT 1`, [found.userId]);
  if (cur[0]?.status === "lifetime") return;

  // Renovação em dia (até 3 dias de atraso) continua do fim anterior; senão, conta a partir do pagamento.
  const prevEnd = cur[0]?.current_period_end ? new Date(cur[0].current_period_end as string | Date) : null;
  const onTime = prevEnd && prevEnd.getTime() > paidAt.getTime() - 3 * 86_400_000;
  const base = onTime ? prevEnd : paidAt;
  const newEnd = addMonths(base, cycleMonths(cycle));

  // A ordem dos eventos não é garantida: se o payload já diz CANCELLED, não "reativa".
  const status = sub.status === "CANCELLED" ? "canceled" : "active";

  await db(
    `INSERT INTO public.subscriptions
       (user_id, status, cycle, current_period_end, provider_customer_id, provider_subscription_id, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (user_id) DO UPDATE SET
       status = EXCLUDED.status,
       cycle = EXCLUDED.cycle,
       current_period_end = EXCLUDED.current_period_end,
       provider_customer_id = COALESCE(EXCLUDED.provider_customer_id, subscriptions.provider_customer_id),
       provider_subscription_id = COALESCE(EXCLUDED.provider_subscription_id, subscriptions.provider_subscription_id),
       canceled_at = CASE WHEN EXCLUDED.status = 'active' THEN NULL ELSE subscriptions.canceled_at END,
       updated_at = now()
     WHERE subscriptions.status <> 'lifetime'`,
    [found.userId, status, cycle, newEnd.toISOString(), str(obj(data.customer).id), str(sub.id)],
  );
  invalidatePlanCache(found.userId);
}

async function handleCancelled(data: Obj): Promise<void> {
  const found = await findUser(data);
  if (!found) return;
  const reason = str(obj(data.subscription).cancelledDueTo) ?? "";
  const cutNow = IMMEDIATE_CANCEL.some((re) => re.test(reason));
  await getDb()(
    `UPDATE public.subscriptions
     SET status = 'canceled',
         canceled_at = COALESCE(canceled_at, now()),
         current_period_end = CASE WHEN $2::boolean THEN LEAST(COALESCE(current_period_end, now()), now()) ELSE current_period_end END,
         updated_at = now()
     WHERE user_id = $1 AND status <> 'lifetime'`,
    [found.userId, cutNow],
  );
  invalidatePlanCache(found.userId);
}

export async function POST(req: NextRequest) {
  const raw = await req.text();

  // Duas provas, como a AbacatePay recomenda: secret (origem) e assinatura HMAC (integridade).
  const secret = req.headers.get("x-webhook-secret") ?? req.nextUrl.searchParams.get("webhookSecret");
  if (!verifyWebhookSecret(secret) || !verifyWebhookSignature(raw, req.headers.get("x-webhook-signature"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: Obj;
  try {
    body = obj(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const event = str(body.event);
  const eventId = str(body.id);
  const data = obj(body.data);
  if (!event || !eventId) return NextResponse.json({ ok: true, ignored: true });

  // Eventos de outro ambiente (teste x produção) não mexem nos nossos dados.
  if (typeof body.devMode === "boolean" && body.devMode !== isSandbox()) {
    return NextResponse.json({ ok: true, ignored: "environment" });
  }

  const handlers: Record<string, (d: Obj) => Promise<void>> = {
    "subscription.completed": handlePaid,
    "subscription.renewed": handlePaid,
    "subscription.cancelled": handleCancelled,
  };
  const handler = handlers[event];
  if (!handler) return NextResponse.json({ ok: true, ignored: event });

  // Idempotência: reserva o id do evento e o do pagamento antes de processar. Se falhar, libera para a nova tentativa.
  const keys = [`evt:${eventId}`];
  const paymentId = str(obj(data.payment).id);
  if (paymentId && handler === handlePaid) keys.push(`pay:${paymentId}`);

  const db = getDb();
  const claimed: string[] = [];
  try {
    for (const key of keys) {
      const r = await db(`INSERT INTO public.billing_events (key, kind) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key`, [key, event]);
      if (r.length === 0) {
        if (claimed.length) await db(`DELETE FROM public.billing_events WHERE key = ANY($1::text[])`, [claimed]);
        return NextResponse.json({ ok: true, duplicate: true });
      }
      claimed.push(key);
    }
    await handler(data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("abacatepay webhook:", err);
    if (claimed.length) await db(`DELETE FROM public.billing_events WHERE key = ANY($1::text[])`, [claimed]).catch(() => {});
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
