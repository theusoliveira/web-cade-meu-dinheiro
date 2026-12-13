"use server";

import { getDb } from "@/lib/db/client";
import { requireUserId } from "@/lib/server/guard";
import { getUserPlan, invalidatePlanCache } from "@/lib/server/plan";
import { TRIAL_DAYS, type PlanInfo } from "@/lib/plan";

/**
 * Aceita o teste grátis: os 7 dias começam agora. Atômico e uma vez só por
 * usuário — só funciona se ele nunca usou o teste nem teve assinatura.
 */
export async function startFreeTrial(): Promise<{ ok: true; plan: PlanInfo } | { ok: false; error: string }> {
  const userId = await requireUserId();
  try {
    const rows = await getDb()(
      `UPDATE public.users u
       SET trial_ends_at = now() + make_interval(days => $2::int)
       WHERE u.id = $1
         AND u.trial_ends_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id = u.id)
       RETURNING u.trial_ends_at`,
      [userId, TRIAL_DAYS],
    );
    invalidatePlanCache(userId);
    if (rows.length === 0) return { ok: false, error: "O teste grátis não está disponível para a sua conta." };
    return { ok: true, plan: await getUserPlan(userId) };
  } catch (err) {
    console.error(err);
    return { ok: false, error: "Não foi possível iniciar o teste. Tente novamente." };
  }
}
