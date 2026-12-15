-- Migração 014: login com Google
-- Execute no SQL Editor do Neon (depois da 013).
--
-- password: passa a aceitar vazio (quem entra só pelo Google não tem senha).
-- google_id: identificador estável da conta Google ("sub"), único por usuário.
-- A restrição garante que toda conta tem alguma forma de entrar (senha ou Google).

ALTER TABLE public.users ALTER COLUMN password DROP NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS google_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_key ON public.users (google_id) WHERE google_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_has_login_method') THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_has_login_method CHECK (password IS NOT NULL OR google_id IS NOT NULL);
  END IF;
END $$;
