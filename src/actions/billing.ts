"use server";

import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db/client";
import { requireUserId, vEnum } from "@/lib/server/guard";
import { getUserPlan, invalidatePlanCache } from "@/lib/server/plan";
import {
  AbacateError,
  appUrl,
  cancelSubscription,
  createCustomer,
  createSubscriptionCheckout,
  productIdFor,
} from "@/lib/server/abacatepay";
import { PLAN_OPTIONS, type PlanInfo } from "@/lib/plan";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const CYCLES = PLAN_OPTIONS.map((o) => o.cycle);

/** Cria o checkout na AbacatePay e devolve o link de pagamento. Nenhum dado de pagamento passa por aqui. */
export async function startCheckout(cycle: string): Promise<Result<{ url: string }>> {
  const userId = await requireUserId();
  try {
    const chosen = vEnum(cycle, CYCLES, "plano");

    const plan = await getUserPlan(userId);
    if (plan.source === "lifetime") return { ok: false, error: "Sua conta tem plano vitalício." };
    if (plan.source === "subscription" && !plan.cancelAtPeriodEnd) {
      return { ok: false, error: "Você já tem uma assinatura ativa." };
    }

    const db = getDb();
    const rows = await db(`SELECT email, full_name, cpf FROM public.users WHERE id = $1 LIMIT 1`, [userId]);
    const u = rows[0];
    if (!u) return { ok: false, error: "Conta não encontrada." };

    const customer = await createCustomer({
      email: u.email as string,
      name: (u.full_name as string | null) || undefined,
      taxId: (u.cpf as string | null) || undefined,
    });

    // O external_id é único por tentativa: a AbacatePay devolve o checkout antigo se o id se repetir.
    const externalId = `cmd_${randomUUID()}`;
    await db(
      `INSERT INTO public.subscription_checkouts (external_id, user_id, cycle) VALUES ($1, $2, $3)`,
      [externalId, userId, chosen],
    );

    const base = appUrl();
    const checkout = await createSubscriptionCheckout({
      productId: productIdFor(chosen),
      customerId: customer.id,
      externalId,
      completionUrl: `${base}/?checkout=ok`,
      returnUrl: `${base}/`,
    });
    await db(`UPDATE public.subscription_checkouts SET provider_checkout_id = $1 WHERE external_id = $2`, [
      checkout.id,
      externalId,
    ]);
    return { ok: true, url: checkout.url };
  } catch (err) {
    console.error("startCheckout:", err);
    if (err instanceof AbacateError) return { ok: false, error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes." };
    return { ok: false, error: "Não foi possível iniciar a assinatura. Tente novamente." };
  }
}

/** Cancela a cobrança futura. O acesso continua até o fim do período já pago. */
export async function cancelMySubscription(): Promise<Result<{ plan: PlanInfo }>> {
  const userId = await requireUserId();
  try {
    const db = getDb();
    const rows = await db(
      `SELECT status, provider_subscription_id FROM public.subscriptions WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    const sub = rows[0];
    if (!sub || sub.status !== "active" || !sub.provider_subscription_id) {
      return { ok: false, error: "Não há assinatura ativa para cancelar." };
    }

    try {
      await cancelSubscription(sub.provider_subscription_id as string);
    } catch (err) {
      // Já cancelada ou inexistente na AbacatePay: não há mais cobrança futura, então só atualizamos aqui.
      const gone = err instanceof AbacateError && err.status === 400 && /not found|doesn't exist|not active/i.test(err.message);
      if (!gone) throw err;
    }
    await db(
      `UPDATE public.subscriptions SET status = 'canceled', canceled_at = now(), updated_at = now()
       WHERE user_id = $1 AND status = 'active'`,
      [userId],
    );
    invalidatePlanCache(userId);
    return { ok: true, plan: await getUserPlan(userId) };
  } catch (err) {
    console.error("cancelMySubscription:", err);
    return { ok: false, error: "Não foi possível cancelar agora. Tente novamente em instantes." };
  }
}
