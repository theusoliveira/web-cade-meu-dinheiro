/**
 * Regras de plano (grátis / teste / pago / vitalício). Código puro, usado
 * pelo servidor (que decide o acesso) e pelo cliente (que só mostra avisos).
 */

/** Páginas que exigem plano pago. Grátis: Início, Lançamentos, Objetivos, Configurações e perfil. */
export const PAID_NAV_KEYS = [
  "lancamentos_pj",
  "distribuicao_pj",
  "distribuicao_clt",
  "rebalanceador",
  "controle",
] as const;

export const TRIAL_DAYS = 7;

/** Planos pagos: preço em centavos e duração do ciclo em meses. */
export const PLAN_OPTIONS = [
  { cycle: "monthly", label: "Mensal", priceCents: 2990, months: 1 },
  { cycle: "quarterly", label: "Trimestral", priceCents: 8490, months: 3 },
  { cycle: "annual", label: "Anual", priceCents: 32290, months: 12 },
] as const;

export function cycleMonths(cycle: BillingCycle): number {
  return PLAN_OPTIONS.find((o) => o.cycle === cycle)!.months;
}

/**
 * Margem técnica (não é tolerância de cobrança): a renovação é confirmada por
 * webhook, que pode chegar algumas horas depois do vencimento. Só vale para
 * assinaturas ativas — uma assinatura cancelada termina exatamente no fim do período.
 */
export const PERIOD_MARGIN_MS = 6 * 60 * 60 * 1000;

export type PlanSource = "lifetime" | "subscription" | "trial" | "free";
export type BillingCycle = "monthly" | "quarterly" | "annual";

export type PlanInfo = {
  isPro: boolean;
  source: PlanSource;
  /** ISO: fim do teste ou do período pago (null no vitalício e no grátis) */
  until: string | null;
  /** Assinatura cancelada: o acesso segue até "until" e não renova */
  cancelAtPeriodEnd: boolean;
  cycle: BillingCycle | null;
  /** Nunca usou o teste nem assinou: pode aceitar os 7 dias grátis */
  trialAvailable: boolean;
};

export type PlanRow = {
  trialEndsAt: Date | string | null;
  status: string | null;
  cycle: string | null;
  currentPeriodEnd: Date | string | null;
};

export const FREE_PLAN: PlanInfo = { isPro: false, source: "free", until: null, cancelAtPeriodEnd: false, cycle: null, trialAvailable: false };

export function isPaidNav(key: string): boolean {
  return (PAID_NAV_KEYS as readonly string[]).includes(key);
}

function toDate(v: Date | string | null): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toCycle(v: string | null): BillingCycle | null {
  return v === "monthly" || v === "quarterly" || v === "annual" ? v : null;
}

/** Plano efetivo do usuário num instante. Sem tolerância além da margem técnica acima. */
export function computePlan(row: PlanRow, now: Date = new Date()): PlanInfo {
  if (row.status === "lifetime") {
    return { isPro: true, source: "lifetime", until: null, cancelAtPeriodEnd: false, cycle: null, trialAvailable: false };
  }

  const periodEnd = toDate(row.currentPeriodEnd);
  if ((row.status === "active" || row.status === "canceled") && periodEnd) {
    const canceled = row.status === "canceled";
    const limit = periodEnd.getTime() + (canceled ? 0 : PERIOD_MARGIN_MS);
    if (now.getTime() < limit) {
      return {
        isPro: true,
        source: "subscription",
        until: periodEnd.toISOString(),
        cancelAtPeriodEnd: canceled,
        cycle: toCycle(row.cycle),
        trialAvailable: false,
      };
    }
  }

  const trialEnd = toDate(row.trialEndsAt);
  if (trialEnd && now.getTime() < trialEnd.getTime()) {
    return { isPro: true, source: "trial", until: trialEnd.toISOString(), cancelAtPeriodEnd: false, cycle: null, trialAvailable: false };
  }

  // Sem teste usado e sem nenhuma assinatura: pode aceitar o teste de 7 dias.
  return { ...FREE_PLAN, trialAvailable: !row.trialEndsAt && !row.status };
}
