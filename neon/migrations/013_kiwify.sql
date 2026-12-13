-- Migração 013: cobrança pela Kiwify
-- Execute no SQL Editor do Neon (depois da 012).
--
-- billing_unmatched: pagamentos da Kiwify cujo e-mail não bate com nenhuma conta do sistema.
--   Ficam guardados para você ligar à conta certa na mão (ou o usuário usar o mesmo e-mail).
-- As tabelas subscription_checkouts e billing_events da 012 continuam: billing_events segue
--   servindo para ignorar avisos repetidos; subscription_checkouts deixa de ser usada.

CREATE TABLE IF NOT EXISTS public.billing_unmatched (
  id              BIGSERIAL PRIMARY KEY,
  event           TEXT NOT NULL,
  email           TEXT,
  subscription_id TEXT,
  order_id        TEXT,
  cycle           TEXT,
  access_until    TIMESTAMPTZ,
  received_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS billing_unmatched_email_idx ON public.billing_unmatched (lower(email));
