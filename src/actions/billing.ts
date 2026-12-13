"use server";

import { requireUserId, vEnum } from "@/lib/server/guard";
import { getUserPlan } from "@/lib/server/plan";
import { checkoutUrlFor } from "@/lib/server/kiwify";
import { PLAN_OPTIONS } from "@/lib/plan";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

const CYCLES = PLAN_OPTIONS.map((o) => o.cycle);

/** Devolve o link de checkout (Kiwify) do plano escolhido. Nenhum dado de pagamento passa por aqui. */
export async function getCheckoutUrl(cycle: string): Promise<Result<{ url: string }>> {
  const userId = await requireUserId();
  try {
    const chosen = vEnum(cycle, CYCLES, "plano");
    const plan = await getUserPlan(userId);
    if (plan.source === "lifetime") return { ok: false, error: "Sua conta tem plano vitalício." };
    if (plan.source === "subscription" && !plan.cancelAtPeriodEnd) {
      return { ok: false, error: "Você já tem uma assinatura ativa." };
    }
    const url = checkoutUrlFor(chosen);
    if (!url) return { ok: false, error: "Este plano ainda não está disponível. Tente novamente mais tarde." };
    return { ok: true, url };
  } catch (err) {
    console.error("getCheckoutUrl:", err);
    return { ok: false, error: "Não foi possível abrir o pagamento. Tente novamente." };
  }
}
