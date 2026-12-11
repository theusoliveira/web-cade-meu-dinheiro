"use server";

import { getDb } from "@/lib/db/client";
import type { EntryKind } from "@/lib/finance";
import { requireUserId, vDate } from "@/lib/server/guard";

/**
 * Lembretes vêm dos lançamentos marcados com "Lembrar".
 * - Lançamento avulso: pendente enquanto o valor for 0; com valor, conta como pago.
 * - Lançamento fixo: a ocorrência de cada mês é paga quando existe lançamento
 *   daquele mês (ligado ao fixo) com valor > 0. Fica vencida até ser paga —
 *   uma pendência por lançamento fixo, a mais antiga em aberto.
 */
export type ReminderRecord = {
  /** Chave única na lista */
  id: string;
  name: string;
  kind: EntryKind;
  scope: "personal" | "business";
  /** YYYY-MM-DD da ocorrência em aberto */
  dueDate: string;
  reminderDays: number;
  expectedValue: number | null;
};

// Nomes de tabela vêm deste mapa fixo — nunca de entrada do usuário.
const SCOPES = [
  { scope: "personal", entries: "entries", fixed: "fixed_entries" },
  { scope: "business", entries: "pj_entries", fixed: "pj_fixed_entries" },
] as const;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function dueIn(y: number, m0: number, dayOfMonth: number): string {
  const last = new Date(y, m0 + 1, 0).getDate();
  return `${y}-${pad(m0 + 1)}-${pad(Math.min(dayOfMonth, last))}`;
}

/** Ocorrência em aberto de um lançamento fixo (ver regra no topo do arquivo). */
function openOccurrence(
  today: string,
  createdYm: string,
  dayOfMonth: number,
  paidMonths: Set<string>,
): string {
  const curY = Number(today.slice(0, 4));
  const curM = Number(today.slice(5, 7)) - 1;
  let y = Number(createdYm.slice(0, 4));
  let m = Number(createdYm.slice(5, 7)) - 1;

  while (y < curY || (y === curY && m <= curM)) {
    if (!paidMonths.has(`${y}-${pad(m + 1)}`)) return dueIn(y, m, dayOfMonth);
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  // Tudo pago até o mês atual: a próxima é a do mês seguinte.
  return curM === 11 ? dueIn(curY + 1, 0, dayOfMonth) : dueIn(curY, curM + 1, dayOfMonth);
}

/** Lembretes pendentes: dentro da janela de antecedência ou já vencidos. */
export async function fetchReminders(today: string): Promise<ReminderRecord[]> {
  const userId = await requireUserId();
  const todayYmd = vDate(today, "hoje");
  const db = getDb();

  const perScope = await Promise.all(
    SCOPES.map(async ({ scope, entries, fixed }) => {
      const [singles, templates] = await Promise.all([
        db(
          `SELECT id, kind, description, date::text AS date, reminder_days
           FROM public.${entries}
           WHERE user_id = $1 AND reminder_days IS NOT NULL
             AND fixed_entry_id IS NULL AND value = 0`,
          [userId],
        ),
        db(
          `SELECT id, kind, description, day_of_month, reminder_days,
                  to_char(created_at, 'YYYY-MM') AS created_ym
           FROM public.${fixed}
           WHERE user_id = $1 AND reminder_days IS NOT NULL`,
          [userId],
        ),
      ]);

      const paid = new Map<string, Set<string>>();
      if (templates.length > 0) {
        const rows = await db(
          `SELECT fixed_entry_id, to_char(date, 'YYYY-MM') AS ym
           FROM public.${entries}
           WHERE user_id = $1 AND value > 0 AND fixed_entry_id = ANY($2::text[])`,
          [userId, templates.map((t) => t.id as string)],
        );
        for (const r of rows) {
          const key = r.fixed_entry_id as string;
          if (!paid.has(key)) paid.set(key, new Set());
          paid.get(key)!.add(r.ym as string);
        }
      }

      const list: ReminderRecord[] = [];
      for (const r of singles) {
        list.push({
          id: `entry:${scope}:${r.id}`,
          name: (r.description as string | null) || "Sem título",
          kind: r.kind as EntryKind,
          scope,
          dueDate: r.date as string,
          reminderDays: Number(r.reminder_days),
          expectedValue: null,
        });
      }
      for (const t of templates) {
        list.push({
          id: `fixed:${scope}:${t.id}`,
          name: (t.description as string | null) || "Sem título",
          kind: t.kind as EntryKind,
          scope,
          dueDate: openOccurrence(
            todayYmd,
            t.created_ym as string,
            Number(t.day_of_month),
            paid.get(t.id as string) ?? new Set(),
          ),
          reminderDays: Number(t.reminder_days),
          expectedValue: null,
        });
      }
      return list;
    }),
  );

  const now = new Date(`${todayYmd}T00:00:00`);
  return perScope
    .flat()
    .filter((r) => {
      const remindFrom = new Date(`${r.dueDate}T00:00:00`);
      remindFrom.setDate(remindFrom.getDate() - r.reminderDays);
      return remindFrom <= now;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
