-- Migração 009: Recebimentos na Distribuição CLT (ex.: adiantamento + pagamento)
-- Execute no SQL Editor do Neon ANTES do deploy.
--
-- A distribuição CLT passa a ter uma lista de recebimentos (nome + valor).
-- O salário total é a soma dos recebimentos, e cada item da distribuição pode
-- dizer com qual recebimento é pago (receipt_id; NULL = sem definir).

CREATE TABLE IF NOT EXISTS public.clt_receipts (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  value       NUMERIC NOT NULL DEFAULT 0 CHECK (value >= 0),
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS clt_receipts_user_idx ON public.clt_receipts (user_id, sort_order);

-- Se o recebimento for apagado, os itens voltam para "sem definir".
ALTER TABLE public.clt_distribution_items
  ADD COLUMN IF NOT EXISTS receipt_id TEXT REFERENCES public.clt_receipts(id) ON DELETE SET NULL;

-- O salário atual de cada usuário vira um recebimento chamado "Salário".
-- Só roda para quem ainda não tem recebimentos (pode ser executada de novo sem duplicar).
INSERT INTO public.clt_receipts (id, user_id, name, value, sort_order)
SELECT 'r' || substr(md5(m.user_id || clock_timestamp()::text), 1, 20), m.user_id, 'Salário', m.salary, 0
FROM public.clt_distribution_months m
WHERE m.month = 'global'
  AND m.salary > 0
  AND NOT EXISTS (SELECT 1 FROM public.clt_receipts r WHERE r.user_id = m.user_id);

-- A coluna clt_distribution_months.salary fica sem uso; pode ser removida depois de validar.
