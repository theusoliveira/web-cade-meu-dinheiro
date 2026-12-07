"use server";

import type { FinanceEntry } from "@/lib/finance";
import { requireUserId, vYear, vYm } from "@/lib/server/guard";
import { fetchDueAlerts, type AlertRecord } from "@/actions/alerts";
import { fetchCardMonthTotals } from "@/actions/cardEntries";
import { fetchMonthlyEntries, fetchOpeningBalance, fetchYearlyEntries } from "@/actions/entries";
import { fetchObjectives, type ObjectiveRecord } from "@/actions/objectives";
import { fetchRebalanceClasses, type RebalanceClassRecord } from "@/actions/rebalance";

export type DashboardPayload = {
  // Essenciais: se algum falhar, a action inteira falha.
  entries: FinanceEntry[];
  monthEntries: FinanceEntry[];
  monthOpening: number;
  alerts: AlertRecord[];
  objectives: ObjectiveRecord[];
  janOpening: number;
  // Complementares: null quando a consulta falhou (o dashboard aparece sem eles).
  prevMonthEntries: FinanceEntry[] | null;
  pjEntries: FinanceEntry[] | null;
  pjOpening: number | null;
  card: { expense: number; income: number; count: number } | null;
  classes: RebalanceClassRecord[] | null;
};

function prevYm(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

const ok = <T,>(r: PromiseSettledResult<T>): T | null => (r.status === "fulfilled" ? r.value : null);

/**
 * Todos os dados do dashboard em uma única chamada: o Next executa Server
 * Actions do mesmo cliente em fila, então 11 chamadas separadas somavam o
 * tempo de cada ida e volta. Aqui as consultas rodam em paralelo no servidor.
 * Cada função chamada continua exigindo sessão e validando seus argumentos.
 */
export async function fetchDashboardData(year: string, currentYm: string): Promise<DashboardPayload> {
  await requireUserId();
  const y = vYear(year);
  const ym = vYm(currentYm);

  const [core, extra] = await Promise.all([
    Promise.all([
      fetchYearlyEntries(y, "personal"),
      fetchMonthlyEntries(ym, "personal"),
      fetchOpeningBalance(ym, "personal"),
      fetchDueAlerts(),
      fetchObjectives(),
      fetchOpeningBalance(`${y}-01`, "personal"),
    ]),
    Promise.allSettled([
      fetchMonthlyEntries(prevYm(ym), "personal"),
      fetchMonthlyEntries(ym, "business"),
      fetchOpeningBalance(ym, "business"),
      fetchCardMonthTotals(ym),
      fetchRebalanceClasses(),
    ]),
  ]);

  const [entries, monthEntries, monthOpening, alerts, objectives, janOpening] = core;
  return {
    entries,
    monthEntries,
    monthOpening,
    alerts,
    objectives,
    janOpening,
    prevMonthEntries: ok(extra[0]),
    pjEntries: ok(extra[1]),
    pjOpening: ok(extra[2]),
    card: ok(extra[3]),
    classes: ok(extra[4]),
  };
}
