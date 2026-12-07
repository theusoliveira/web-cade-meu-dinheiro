-- Migração 007: Pagamento de alertas (marcar conta como paga)
-- Execute no SQL Editor do Neon

-- Data a partir da qual o alerta passa a ser acompanhado como "vencido".
-- Alertas já existentes recebem a data desta migração, então contas antigas
-- não aparecem de repente como vencidas.
ALTER TABLE public.alerts
  ADD COLUMN IF NOT EXISTS track_from DATE NOT NULL DEFAULT CURRENT_DATE;

-- Um registro por ocorrência paga. period = 'YYYY-MM' (recorrentes) ou 'once' (conta única).
CREATE TABLE IF NOT EXISTS public.alert_payments (
  alert_id  TEXT NOT NULL REFERENCES public.alerts(id) ON DELETE CASCADE,
  user_id   TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  period    TEXT NOT NULL,
  paid_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (alert_id, period)
);
CREATE INDEX IF NOT EXISTS alert_payments_user_idx ON public.alert_payments (user_id);
