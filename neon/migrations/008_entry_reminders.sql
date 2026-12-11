-- Migração 008: Lembretes nos lançamentos (substitui a tela de Alertas)
-- Execute no SQL Editor do Neon ANTES do deploy.
--
-- Só lançamentos fixos (recorrentes) têm lembrete.
-- reminder_days = quantos dias antes do vencimento o fixo aparece como lembrete
-- (NULL = sem lembrete). Todo mês começa pendente (valor 0); ao preencher o valor
-- do mês, conta como pago e sai dos lembretes.

ALTER TABLE public.fixed_entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);
ALTER TABLE public.pj_fixed_entries
  ADD COLUMN IF NOT EXISTS reminder_days INTEGER CHECK (reminder_days BETWEEN 0 AND 365);

-- A tabela antiga de alertas (public.alerts / public.alert_payments) fica sem uso.
-- Apague quando validar o novo fluxo.
