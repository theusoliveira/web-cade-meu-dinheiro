"use server";

import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db/client";
import { rateLimit, resetRateLimit } from "@/lib/server/rateLimit";
import { getUserPlan } from "@/lib/server/plan";
import { requireUserId, vText, vObject, ValidationError } from "@/lib/server/guard";
import {
  HIDEABLE_NAV_KEYS,
  sanitizeSettings,
  type UserProfile,
  type UserSettings,
} from "@/lib/settings";

function maskCpf(cpf: string | null): string {
  const d = (cpf ?? "").replace(/\D/g, "");
  return d.length === 11 ? `***.***.***-${d.slice(9)}` : "";
}

function isValidEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** Perfil do usuário logado, ou null sem sessão (usado pela página inicial). */
export async function fetchCurrentProfile(): Promise<UserProfile | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  const rows = await getDb()(
    `SELECT full_name, display_name, email, cpf, settings, (password IS NOT NULL) AS has_password, (google_id IS NOT NULL) AS google_linked
     FROM public.users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    plan: await getUserPlan(userId),
    fullName: ((row.full_name as string | null) ?? "").toString(),
    displayName: ((row.display_name as string | null) ?? "").toString(),
    email: row.email as string,
    cpfMasked: maskCpf(row.cpf as string | null),
    hasPassword: row.has_password === true,
    googleLinked: row.google_linked === true,
    settings: sanitizeSettings(row.settings),
  };
}

export async function updateProfileNames(
  fullName: string,
  displayName: string,
): Promise<{ fullName: string; displayName: string }> {
  const userId = await requireUserId();
  const full = vText(fullName, "nome completo", { max: 120, required: true });
  const display = vText(displayName, "nome de exibição", { max: 60 });
  await getDb()(
    `UPDATE public.users SET full_name = $1, display_name = $2 WHERE id = $3`,
    [full, display || null, userId],
  );
  return { fullName: full, displayName: display };
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/** Em produção o Next esconde a mensagem de erros lançados; por isso devolvemos o texto no resultado. */
async function guarded<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof ValidationError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "Erro inesperado. Tente novamente." };
  }
}

async function checkCurrentPassword(userId: string, password: unknown): Promise<void> {
  if (typeof password !== "string" || !password || password.length > 128) {
    throw new ValidationError("Informe a senha atual.");
  }
  // 5 tentativas a cada 15 minutos: barra força bruta com a sessão aberta.
  const key = `profile-pwd:${userId}`;
  if (!rateLimit(key, 5, 15 * 60_000)) {
    throw new ValidationError("Muitas tentativas. Tente novamente em alguns minutos.");
  }
  const rows = await getDb()(`SELECT password FROM public.users WHERE id = $1 LIMIT 1`, [userId]);
  const hash = rows[0]?.password as string | undefined;
  if (!hash) throw new ValidationError("Esta conta não tem senha. Crie uma em Alterar senha.");
  const ok = await bcrypt.compare(password, hash);
  if (!ok) throw new ValidationError("Senha atual incorreta.");
  resetRateLimit(key);
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<ActionResult> {
  const userId = await requireUserId();
  return guarded(async () => {
    if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 72) {
      throw new ValidationError("A nova senha precisa ter entre 8 e 72 caracteres.");
    }
    await checkCurrentPassword(userId, currentPassword);
    if (newPassword === currentPassword) {
      throw new ValidationError("A nova senha precisa ser diferente da atual.");
    }
    const hash = await bcrypt.hash(newPassword, 12);
    await getDb()(`UPDATE public.users SET password = $1 WHERE id = $2`, [hash, userId]);
    return undefined;
  });
}

/** Cria a primeira senha de uma conta que entra pelo Google. Só vale enquanto a conta não tem senha. */
export async function createPassword(newPassword: string): Promise<ActionResult> {
  const userId = await requireUserId();
  return guarded(async () => {
    if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 72) {
      throw new ValidationError("A senha precisa ter entre 8 e 72 caracteres.");
    }
    const hash = await bcrypt.hash(newPassword, 12);
    const rows = await getDb()(
      `UPDATE public.users SET password = $1 WHERE id = $2 AND password IS NULL RETURNING id`,
      [hash, userId],
    );
    if (rows.length === 0) throw new ValidationError("Esta conta já tem senha. Use Alterar senha.");
    return undefined;
  });
}

export async function changeEmail(newEmail: string, currentPassword: string): Promise<ActionResult<{ email: string }>> {
  const userId = await requireUserId();
  return guarded(async () => {
    const linked = await getDb()(`SELECT google_id FROM public.users WHERE id = $1 LIMIT 1`, [userId]);
    if (linked[0]?.google_id) throw new ValidationError("O e-mail desta conta vem do Google e não pode ser alterado.");
    const email = vText(newEmail, "e-mail", { max: 254, required: true }).toLowerCase();
    if (!isValidEmail(email)) throw new ValidationError("E-mail inválido.");
    await checkCurrentPassword(userId, currentPassword);

    let updated = false;
    try {
      const rows = await getDb()(
        `UPDATE public.users SET email = $1
         WHERE id = $2 AND google_id IS NULL AND NOT EXISTS (SELECT 1 FROM public.users WHERE email = $1 AND id <> $2)
         RETURNING email`,
        [email, userId],
      );
      updated = rows.length > 0;
    } catch {
      // Corrida com a restrição UNIQUE do banco.
    }
    if (!updated) throw new ValidationError("Não foi possível usar esse e-mail.");
    return { email };
  });
}

export async function updateUserSettings(settings: UserSettings): Promise<UserSettings> {
  const userId = await requireUserId();
  const obj = vObject(settings, "configurações");
  const hidden = obj.hiddenNav;
  if (!Array.isArray(hidden) || hidden.length > HIDEABLE_NAV_KEYS.length) {
    throw new ValidationError("Valor inválido: menus");
  }
  for (const k of hidden) {
    if (typeof k !== "string" || !(HIDEABLE_NAV_KEYS as readonly string[]).includes(k)) {
      throw new ValidationError("Valor inválido: menus");
    }
  }
  const clean = sanitizeSettings({ hiddenNav: hidden });
  await getDb()(`UPDATE public.users SET settings = $1::jsonb WHERE id = $2`, [
    JSON.stringify(clean),
    userId,
  ]);
  return clean;
}
