import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { invalidatePlanCache } from "@/lib/server/plan";
import { cycleFromFrequency, verifyWebhookSignature } from "@/lib/server/kiwify";
import { cycleMonths, type BillingCycle } from "@/lib/plan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
/** A Kiwify capitaliza alguns blocos (Customer, Subscription); aceita as duas grafias. */
const block = (body: Obj, name: string): Obj => obj(body[name] ?? body[name.toLowerCase()]);
const toDate = (v: unknown): Date | null => {
  const s = str(v);
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

type Parsed = {
  event: string;
  orderId: string | null;
  subscriptionId: string | null;
  email: string | null;
  cycle: BillingCycle | null;
  accessUntil: Date | null;
  hasAccess: boolean | null;
  subscriptionStatus: string | null;
  approvedAt: Date | null;
};

function parse(body: Obj): Parsed {
  const sub = block(body, "Subscription");
  const access = obj(sub.customer_access);
  const customer = block(body, "Customer");
  return {
    event: str(body.webhook_event_type) ?? "",
    orderId: str(body.order_id),
    subscriptionId: str(body.subscription_id) ?? str(sub.id),
    email: str(customer.email)?.trim().toLowerCase() ?? null,
    cycle: cycleFromFrequency(obj(sub.plan).frequency),
    accessUntil: toDate(access.access_until) ?? toDate(sub.next_payment),
    hasAccess: typeof access.has_access === "boolean" ? access.has_access : null,
    subscriptionStatus: str(sub.status),
    approvedAt: toDate(body.approved_date),
  };
}

/** Acha a conta: primeiro pela assinatura já conhecida, depois pelo e-mail do pagamento. */
async function findUserId(p: Parsed): Promise<string | null> {
  const db = getDb();
  if (p.subscriptionId) {
    const r = await db(`SELECT user_id FROM public.subscriptions WHERE provider_subscription_id = $1 LIMIT 1`, [p.subscriptionId]);
    if (r[0]) return r[0].user_id as string;
  }
  if (p.email) {
    const r = await db(`SELECT id FROM public.users WHERE lower(email) = $1 LIMIT 1`, [p.email]);
    if (r[0]) return r[0].id as string;
  }
  return null;
}

async function keepUnmatched(p: Parsed): Promise<void> {
  console.warn("kiwify webhook: pagamento sem conta correspondente (guardado em billing_unmatched)");
  await getDb()(
    `INSERT INTO public.billing_unmatched (event, email, subscription_id, order_id, cycle, access_until)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [p.event, p.email, p.subscriptionId, p.orderId, p.cycle, p.accessUntil?.toISOString() ?? null],
  );
}

/** Pagamento confirmado (primeiro ou renovação): libera até o fim do período que a Kiwify informa. */
async function handlePaid(p: Parsed): Promise<void> {
  if (!p.subscriptionId) return; // venda avulsa, não é assinatura
  const userId = await findUserId(p);
  if (!userId) return keepUnmatched(p);

  const db = getDb();
  const cur = await db(`SELECT status, cycle, current_period_end FROM public.subscriptions WHERE user_id = $1 LIMIT 1`, [userId]);
  if (cur[0]?.status === "lifetime") return;

  const cycle = p.cycle ?? (cur[0]?.cycle as BillingCycle | null) ?? null;
  if (!cycle) {
    console.warn("kiwify webhook: ciclo desconhecido");
    return;
  }
  // Sem a data no payload, calcula a partir do pagamento (cobre uma mudança de formato da Kiwify).
  const end = p.accessUntil ?? addMonths(p.approvedAt ?? new Date(), cycleMonths(cycle));

  // A ordem dos avisos não é garantida: se a Kiwify já marcou a assinatura como cancelada, não "reativa".
  const status = p.subscriptionStatus === "canceled" || p.subscriptionStatus === "ended" ? "canceled" : "active";

  await db(
    `INSERT INTO public.subscriptions
       (user_id, status, cycle, current_period_end, provider_subscription_id, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (user_id) DO UPDATE SET
       status = EXCLUDED.status,
       cycle = EXCLUDED.cycle,
       current_period_end = GREATEST(subscriptions.current_period_end, EXCLUDED.current_period_end),
       provider_subscription_id = EXCLUDED.provider_subscription_id,
       canceled_at = CASE WHEN EXCLUDED.status = 'active' THEN NULL ELSE subscriptions.canceled_at END,
       updated_at = now()
     WHERE subscriptions.status <> 'lifetime'`,
    [userId, status, cycle, end.toISOString(), p.subscriptionId],
  );
  invalidatePlanCache(userId);
}

/** Cancelamento: mantém o acesso até o fim do período pago, salvo se a Kiwify disser que não há mais acesso. */
async function handleCanceled(p: Parsed, cutNow: boolean): Promise<void> {
  const userId = await findUserId(p);
  if (!userId) return;
  const cut = cutNow || p.hasAccess === false;
  await getDb()(
    `UPDATE public.subscriptions
     SET status = 'canceled',
         canceled_at = COALESCE(canceled_at, now()),
         current_period_end = CASE WHEN $2::boolean THEN LEAST(COALESCE(current_period_end, now()), now()) ELSE current_period_end END,
         updated_at = now()
     WHERE user_id = $1 AND status <> 'lifetime'`,
    [userId, cut],
  );
  invalidatePlanCache(userId);
}

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.nextUrl.searchParams.get("signature"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: Obj;
  try {
    body = obj(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const p = parse(body);
  // No painel o gatilho se chama compra_aprovada/compra_reembolsada, mas o aviso traz order_approved/order_refunded.
  const paid = handlePaid;
  const refunded = (x: Parsed) => handleCanceled(x, true);
  const handlers: Record<string, (x: Parsed) => Promise<void>> = {
    order_approved: paid,
    compra_aprovada: paid,
    subscription_renewed: paid,
    subscription_canceled: (x) => handleCanceled(x, false),
    order_refunded: refunded,
    compra_reembolsada: refunded,
    chargeback: refunded,
  };
  const handler = handlers[p.event];
  if (!handler) return NextResponse.json({ ok: true, ignored: p.event || "unknown" }); // subscription_late, trial etc.

  // A assinatura não tem id de entrega nem carimbo de tempo: deduplica por pedido + tipo de evento.
  const ref = p.orderId ?? p.subscriptionId;
  if (!ref) return NextResponse.json({ ok: true, ignored: "no-reference" });
  const key = `kiwify:${p.event}:${ref}`;

  const db = getDb();
  try {
    const r = await db(`INSERT INTO public.billing_events (key, kind) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key`, [key, p.event]);
    if (r.length === 0) return NextResponse.json({ ok: true, duplicate: true });
    try {
      await handler(p);
    } catch (err) {
      await db(`DELETE FROM public.billing_events WHERE key = $1`, [key]).catch(() => {});
      throw err;
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("kiwify webhook:", err);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
