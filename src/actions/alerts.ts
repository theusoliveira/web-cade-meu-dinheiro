"use server";

import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/finance/id";
import { requireUserId, vBool, vDate, vId, vInt, vObject, vOptionalMoney, vText } from "@/lib/server/guard";

export type AlertRecord = {
  id: string;
  name: string;
  /**
   * Vencimento da ocorrência em aberto. Recorrentes: a mais antiga não paga
   * (fica vencida até ser paga); se tudo está pago, a do mês seguinte.
   */
  dueDate: string;
  reminderDays: number;
  expectedValue: number | null;
  active: boolean;
  recurring: boolean;    // true = repete todo mês
  dayOfMonth: number | null; // 1–31, usado quando recurring = true
  createdAt: number;
  /** Ocorrência quitada ao marcar como paga: 'YYYY-MM' ou 'once' */
  period: string;
  /** Conta única já paga, ou recorrente com o mês atual pago */
  paid: boolean;
  /** Ocorrência que "Desfazer" reabre (null se não há pagamento recente) */
  paidPeriod: string | null;
};

export type AlertInput = Omit<AlertRecord, "period" | "paid" | "paidPeriod">;

const PERIOD_RE = /^(\d{4}-(0[1-9]|1[0-2])|once)$/;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function ymd(y: number, m0: number, d: number): string {
  return `${y}-${pad(m0 + 1)}-${pad(d)}`;
}

function periodOf(y: number, m0: number): string {
  return `${y}-${pad(m0 + 1)}`;
}

/** Vencimento do mês, limitando o dia ao último dia do mês (ex.: 31 em fevereiro). */
function dueIn(y: number, m0: number, dayOfMonth: number): string {
  const last = new Date(y, m0 + 1, 0).getDate();
  return ymd(y, m0, Math.min(dayOfMonth, last));
}

type Resolved = Pick<AlertRecord, "dueDate" | "period" | "paid" | "paidPeriod">;

/**
 * Recorrentes: considera as ocorrências mensais a partir de `track_from`.
 * A mais antiga não paga é a exibida (continua "vencida" até ser paga — uma
 * por alerta, sem acumular). Quando tudo está pago, mostra a do mês seguinte.
 */
function resolveOccurrence(row: Record<string, unknown>, paidPeriods: Set<string>): Resolved {
  const recurring = Boolean(row.recurring);
  const dayOfMonth = row.day_of_month != null ? Number(row.day_of_month) : null;

  if (!recurring || !dayOfMonth) {
    const paid = paidPeriods.has("once");
    return { dueDate: row.due_date as string, period: "once", paid, paidPeriod: paid ? "once" : null };
  }

  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth();
  const curPeriod = periodOf(curY, curM);
  const curPaid = paidPeriods.has(curPeriod);
  const track = String(row.track_from);
  let y = Number(track.slice(0, 4));
  let m = Number(track.slice(5, 7)) - 1;

  while (y < curY || (y === curY && m <= curM)) {
    const due = dueIn(y, m, dayOfMonth);
    if (due >= track && !paidPeriods.has(periodOf(y, m))) {
      return { dueDate: due, period: periodOf(y, m), paid: curPaid, paidPeriod: curPaid ? curPeriod : null };
    }
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }

  // Tudo pago até o mês atual: a próxima ocorrência é a do mês seguinte.
  const ny = curM === 11 ? curY + 1 : curY;
  const nm = curM === 11 ? 0 : curM + 1;
  return {
    dueDate: dueIn(ny, nm, dayOfMonth),
    period: periodOf(ny, nm),
    paid: curPaid,
    paidPeriod: curPaid ? curPeriod : null,
  };
}

function mapRow(row: Record<string, unknown>, paidPeriods: Set<string>): AlertRecord {
  const recurring = Boolean(row.recurring);
  const dayOfMonth = row.day_of_month != null ? Number(row.day_of_month) : null;
  return {
    id: row.id as string,
    name: row.name as string,
    ...resolveOccurrence(row, paidPeriods),
    reminderDays: Number(row.reminder_days),
    expectedValue: row.expected_value != null ? Number(row.expected_value) : null,
    active: Boolean(row.active),
    recurring,
    dayOfMonth,
    createdAt: new Date(row.created_at as string).getTime(),
  };
}

const ALERT_COLUMNS = `id, name, due_date::text, reminder_days, expected_value::float8,
            active, recurring, day_of_month, created_at, track_from::text`;

async function loadPayments(userId: string): Promise<Map<string, Set<string>>> {
  const rows = await getDb()(
    `SELECT alert_id, period FROM public.alert_payments WHERE user_id = $1`,
    [userId],
  );
  const map = new Map<string, Set<string>>();
  for (const r of rows) {
    const id = r.alert_id as string;
    if (!map.has(id)) map.set(id, new Set());
    map.get(id)!.add(r.period as string);
  }
  return map;
}

export async function fetchAlerts(): Promise<AlertRecord[]> {
  const userId = await requireUserId();
  const [rows, payments] = await Promise.all([
    getDb()(
      `SELECT ${ALERT_COLUMNS}
       FROM public.alerts WHERE user_id = $1`,
      [userId],
    ),
    loadPayments(userId),
  ]);
  return rows
    .map((r) => mapRow(r, payments.get(r.id as string) ?? new Set()))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || b.createdAt - a.createdAt);
}

/** Marca a ocorrência (mês ou "once") como paga. */
export async function markAlertPaid(id: string, period: string): Promise<void> {
  const userId = await requireUserId();
  if (typeof period !== "string" || !PERIOD_RE.test(period)) throw new Error("Período inválido.");
  await getDb()(
    `INSERT INTO public.alert_payments (alert_id, user_id, period)
     SELECT id, user_id, $3 FROM public.alerts WHERE id = $1 AND user_id = $2
     ON CONFLICT (alert_id, period) DO NOTHING`,
    [vId(id), userId, period],
  );
}

/** Desfaz o pagamento da ocorrência. */
export async function undoAlertPaid(id: string, period: string): Promise<void> {
  const userId = await requireUserId();
  if (typeof period !== "string" || !PERIOD_RE.test(period)) throw new Error("Período inválido.");
  await getDb()(
    `DELETE FROM public.alert_payments WHERE alert_id = $1 AND user_id = $2 AND period = $3`,
    [vId(id), userId, period],
  );
}

export async function upsertAlert(alert: AlertInput): Promise<void> {
  const userId = await requireUserId();
  const a = vObject(alert, "alerta");
  const id = a.id ? vId(a.id) : newId();
  const recurring = vBool(a.recurring, "recorrente");
  await getDb()(
    `INSERT INTO public.alerts AS t
       (id, user_id, name, due_date, reminder_days, expected_value, active, recurring, day_of_month)
     VALUES ($1, $2, $3, $4::date, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET
       name           = EXCLUDED.name,
       due_date       = EXCLUDED.due_date,
       reminder_days  = EXCLUDED.reminder_days,
       expected_value = EXCLUDED.expected_value,
       active         = EXCLUDED.active,
       recurring      = EXCLUDED.recurring,
       day_of_month   = EXCLUDED.day_of_month
     WHERE t.user_id = EXCLUDED.user_id`,
    [
      id, userId,
      vText(a.name, "nome", { max: 120, required: true }),
      vDate(a.dueDate, "vencimento"),
      vInt(a.reminderDays, "dias de lembrete", 0, 365),
      vOptionalMoney(a.expectedValue, "valor previsto"),
      vBool(a.active, "ativo"),
      recurring,
      recurring ? vInt(a.dayOfMonth, "dia do mês", 1, 31) : null,
    ],
  );
}

export async function deleteAlert(id: string): Promise<void> {
  const userId = await requireUserId();
  await getDb()(`DELETE FROM public.alerts WHERE id = $1 AND user_id = $2`, [vId(id), userId]);
}

export async function toggleAlert(id: string, active: boolean): Promise<void> {
  const userId = await requireUserId();
  await getDb()(
    `UPDATE public.alerts SET active = $1 WHERE id = $2 AND user_id = $3`,
    [vBool(active, "ativo"), vId(id), userId],
  );
}

/** Retorna alertas pendentes: na janela de lembrete ou já vencidos e não pagos */
export async function fetchDueAlerts(): Promise<AlertRecord[]> {
  const userId = await requireUserId();
  // Recorrentes têm o vencimento resolvido em memória (mapRow); contas únicas
  // vencidas só contam a partir de track_from (não ressuscita contas antigas).
  const [rows, payments] = await Promise.all([
    getDb()(
      `SELECT ${ALERT_COLUMNS}
       FROM public.alerts
       WHERE user_id = $1
         AND active = true
         AND (recurring = true OR due_date >= CURRENT_DATE OR due_date >= track_from)`,
      [userId],
    ),
    loadPayments(userId),
  ]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return rows
    .map((r) => mapRow(r, payments.get(r.id as string) ?? new Set()))
    .filter((a) => {
      // Recorrente sempre expõe a ocorrência em aberto; única só se não paga.
      if (!a.recurring && a.paid) return false;
      const remindFrom = new Date(`${a.dueDate}T00:00:00`);
      remindFrom.setDate(remindFrom.getDate() - a.reminderDays);
      return remindFrom <= today;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
