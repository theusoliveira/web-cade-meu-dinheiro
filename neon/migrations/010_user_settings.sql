-- Migração 010: configurações do usuário (menus visíveis)
-- Execute no SQL Editor do Neon ANTES do deploy.
--
-- settings guarda as preferências em JSON, ex.: {"hiddenNav": ["lancamentos_pj", "distribuicao_pj"]}.
-- Padrão '{}' = tudo visível, então nada muda para quem já usa o sistema.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS settings JSONB NOT NULL DEFAULT '{}'::jsonb;
