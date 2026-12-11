-- Migração 008: Lembretes nos lançamentos (substitui a tela de Alertas)
-- Execute no SQL Editor do Neon ANTES do deploy.
--
-- reminder_days = quantos dias antes da data o lançamento aparece como lembrete.
-- NULL = sem lembrete. Um lançamento com lembrete e valor 0 está "pendente";
-- com valor preenchido, conta como pago e sai dos lembretes.
-- Nos lançamentos fixos, o lembrete vale para todos os meses.

ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);
ALTER TABLE public.pj_entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);
ALTER TABLE public.fixed_entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);
ALTER TABLE public.pj_fixed_entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);

-- A tabela antiga de alertas (public.alerts / public.alert_payments) fica sem uso.
-- Apague quando validar o novo fluxo.
