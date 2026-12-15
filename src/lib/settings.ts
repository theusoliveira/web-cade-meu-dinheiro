/**
 * Páginas do app e preferências do usuário. Sem "use client"/"server-only":
 * usado tanto pelas Server Actions quanto pelos componentes.
 */

import type { PlanInfo } from "@/lib/plan";

/** Páginas que o usuário pode esconder (o Início nunca some). */
export const HIDEABLE_NAV_KEYS = [
  "lancamentos",
  "lancamentos_pj",
  "controle",
  "distribuicao_pj",
  "distribuicao_clt",
  "objetivos",
  "rebalanceador",
] as const;

export type HideableNavKey = (typeof HIDEABLE_NAV_KEYS)[number];

/** Todas as páginas navegáveis; "perfil" abre pelo nome do usuário e não aparece nos menus. */
export type NavKey = "dashboard" | "perfil" | "configuracoes" | HideableNavKey;

export type UserSettings = {
  hiddenNav: HideableNavKey[];
};

export const DEFAULT_SETTINGS: UserSettings = { hiddenNav: [] };

/** Lê o JSON do banco de forma defensiva: ignora chaves desconhecidas. */
export function sanitizeSettings(raw: unknown): UserSettings {
  const hidden =
    raw && typeof raw === "object" && Array.isArray((raw as { hiddenNav?: unknown }).hiddenNav)
      ? ((raw as { hiddenNav: unknown[] }).hiddenNav as unknown[])
      : [];
  const set = new Set<HideableNavKey>();
  for (const k of hidden) {
    if (typeof k === "string" && (HIDEABLE_NAV_KEYS as readonly string[]).includes(k)) {
      set.add(k as HideableNavKey);
    }
  }
  return { hiddenNav: HIDEABLE_NAV_KEYS.filter((k) => set.has(k)) };
}

export type UserProfile = {
  plan: PlanInfo;
  fullName: string;
  displayName: string;
  email: string;
  /** CPF já mascarado pelo servidor (***.***.***-12) */
  cpfMasked: string;
  /** A conta tem senha (contas que entram só pelo Google podem não ter) */
  hasPassword: boolean;
  /** A conta está ligada ao Google: o e-mail vem de lá e não pode ser trocado */
  googleLinked: boolean;
  settings: UserSettings;
};

/** Nome mostrado na saudação e nos menus. */
export function profileLabel(p: Pick<UserProfile, "fullName" | "displayName">): string {
  return (p.displayName || p.fullName || "").trim();
}
