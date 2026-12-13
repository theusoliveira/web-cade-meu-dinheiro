import "server-only";
import { getDb } from "@/lib/db/client";
import { requireUserId } from "@/lib/server/guard";
import { computePlan, type PlanInfo } from "@/lib/plan";

// Cache curto em memória: uma tela dispara várias actions seguidas e cada uma
// confere o plano. Dez segundos não atrapalham uma assinatura recém-paga.
const CACHE_MS = 10_000;
const cache = new Map<string, { at: number; plan: PlanInfo }>();

export function invalidatePlanCache(userId: string) {
  cache.delete(userId);
}

export async function getUserPlan(userId: string): Promise<PlanInfo> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.plan;

  const rows = await getDb()(
    `SELECT u.trial_ends_at, s.status, s.cycle, s.current_period_end
     FROM public.users u
     LEFT JOIN public.subscriptions s ON s.user_id = u.id
     WHERE u.id = $1
     LIMIT 1`,
    [userId],
  );
  const r = rows[0];
  const plan = computePlan({
    trialEndsAt: (r?.trial_ends_at as Date | string | null) ?? null,
    status: (r?.status as string | null) ?? null,
    cycle: (r?.cycle as string | null) ?? null,
    currentPeriodEnd: (r?.current_period_end as Date | string | null) ?? null,
  });

  if (cache.size > 5_000) cache.clear();
  cache.set(userId, { at: Date.now(), plan });
  return plan;
}

export class PlanRequiredError extends Error {
  constructor() {
    super("Recurso disponível apenas no plano pago.");
  }
}

/** Sessão + plano pago (ou teste/vitalício). Use nas actions das páginas pagas. */
export async function requirePro(): Promise<string> {
  const userId = await requireUserId();
  if (!(await getUserPlan(userId)).isPro) throw new PlanRequiredError();
  return userId;
}

/** Lançamentos pessoais são grátis; os de PJ exigem plano pago. */
export async function requireScopeAccess(scope: unknown): Promise<string> {
  return scope === "business" ? requirePro() : requireUserId();
}
