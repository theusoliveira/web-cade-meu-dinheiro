-- Migração 011: planos e assinaturas
-- Execute no SQL Editor do Neon ANTES do deploy (depois da 010).
--
-- Regras:
--   * Quem já está cadastrado agora recebe plano VITALÍCIO (sem cobrança).
--   * Quem se cadastrar depois começa no plano grátis e recebe, ao entrar, uma oferta de 7 dias
--     de teste. O teste só conta a partir do aceite: users.trial_ends_at fica NULL até lá.
--     (trial_ends_at preenchido = teste já usado; não é oferecido de novo.)
--
-- subscriptions.status: 'lifetime' | 'active' | 'canceled'
--   'canceled' = cancelada, mas o acesso continua até current_period_end.
-- O plano efetivo é calculado no servidor a cada acesso (src/lib/plan.ts).

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  user_id                  TEXT PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  status                   TEXT NOT NULL CHECK (status IN ('lifetime', 'active', 'canceled')),
  cycle                    TEXT CHECK (cycle IN ('monthly', 'quarterly', 'annual')),
  current_period_end       TIMESTAMPTZ,
  canceled_at              TIMESTAMPTZ,
  provider_customer_id     TEXT,
  provider_subscription_id TEXT UNIQUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Usuários existentes: plano vitalício. Pode rodar de novo sem duplicar.
INSERT INTO public.subscriptions (user_id, status)
SELECT id, 'lifetime' FROM public.users
ON CONFLICT (user_id) DO NOTHING;
