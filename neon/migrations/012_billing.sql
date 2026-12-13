-- Migração 012: cobrança (AbacatePay)
-- Execute no SQL Editor do Neon (depois da 011).
--
-- subscription_checkouts: cada tentativa de assinatura que o sistema inicia. O external_id é enviado
--   à AbacatePay e volta no webhook (checkout.externalId); é assim que sabemos de qual usuário é o pagamento.
-- billing_events: chaves já processadas dos webhooks (id do evento e id do pagamento), para ignorar repetidos.

CREATE TABLE IF NOT EXISTS public.subscription_checkouts (
  external_id          TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  cycle                TEXT NOT NULL CHECK (cycle IN ('monthly', 'quarterly', 'annual')),
  provider_checkout_id TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscription_checkouts_user_idx ON public.subscription_checkouts (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.billing_events (
  key         TEXT PRIMARY KEY,
  kind        TEXT NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
