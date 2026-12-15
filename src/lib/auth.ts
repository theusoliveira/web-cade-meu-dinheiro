import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { getDb } from "@/lib/db/client";
import { newId } from "@/lib/finance/id";
import { clientIp, rateLimit, resetRateLimit } from "@/lib/server/rateLimit";

// Hash fixo usado quando o e-mail não existe, para que a resposta leve o
// mesmo tempo e não revele quais e-mails estão cadastrados.
const DUMMY_HASH = "$2a$12$adFfB7bjSux1wLdbwGKqg.vWznclFQR5wYKxB01.yNVQifvIE/X4a";

/** O login com Google só aparece (e só funciona) quando as credenciais estão configuradas. */
export const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/**
 * Liga a conta Google a um usuário do sistema (cria se não existir).
 * - Já ligada: só entra.
 * - Mesmo e-mail de uma conta existente: liga automaticamente (o Google garante que o e-mail é do usuário).
 *   A senha antiga é apagada nessa hora: como o cadastro por senha não confirma o e-mail, alguém poderia ter
 *   criado a conta com o e-mail de outra pessoa; sem apagar, essa pessoa continuaria entrando com a senha dela.
 * - Senão: cria uma conta nova, sem senha e sem CPF.
 * Devolve false se a conta não puder entrar.
 */
async function linkGoogleAccount(sub: string, rawEmail: string, name: string | null, givenName: string | null): Promise<boolean> {
  const db = getDb();
  const email = rawEmail.trim().toLowerCase();

  const bySub = await db(`SELECT id FROM public.users WHERE google_id = $1 LIMIT 1`, [sub]);
  if (bySub[0]) return true;

  const byEmail = await db(`SELECT id, google_id FROM public.users WHERE lower(email) = $1 LIMIT 1`, [email]);
  if (byEmail[0]) {
    if (byEmail[0].google_id) return false; // e-mail já ligado a outra conta Google
    const done = await db(
      `UPDATE public.users SET google_id = $1, password = NULL WHERE id = $2 AND google_id IS NULL RETURNING id`,
      [sub, byEmail[0].id],
    );
    return done.length > 0;
  }

  const fullName = (name ?? "").trim().slice(0, 120) || null;
  const displayName = ((givenName ?? name ?? "").trim().split(/\s+/)[0] ?? "").slice(0, 60) || null;
  try {
    await db(
      `INSERT INTO public.users (id, email, password, full_name, display_name, google_id)
       VALUES ($1, $2, NULL, $3, $4, $5)`,
      [newId(), email, fullName, displayName, sub],
    );
  } catch {
    // Corrida com outro login simultâneo: confere se a conta já ficou ligada.
    const again = await db(`SELECT id FROM public.users WHERE google_id = $1 LIMIT 1`, [sub]);
    return again.length > 0;
  }
  return true;
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  providers: [
    ...(googleEnabled
      ? [Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })]
      : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        if (!email || !password || email.length > 254 || password.length > 128) return null;

        // 10 tentativas / 15 min por e-mail e 30 / 15 min por IP.
        const ip = clientIp(request.headers);
        const emailKey = `login:email:${email}`;
        if (!rateLimit(emailKey, 10, 15 * 60_000) || !rateLimit(`login:ip:${ip}`, 30, 15 * 60_000)) {
          return null;
        }

        const rows = await getDb()(
          `SELECT id, email, password, display_name, full_name
           FROM public.users
           WHERE email = $1
           LIMIT 1`,
          [email],
        );

        const user = rows[0];
        // Conta sem senha (entra só pelo Google): compara com o hash fixo e recusa.
        const valid = await bcrypt.compare(password, (user?.password as string | null) ?? DUMMY_HASH);
        if (!user || !user.password || !valid) return null;

        resetRateLimit(emailKey);
        return {
          id: user.id as string,
          email: user.email as string,
          name: ((user.display_name ?? user.full_name) as string) || "",
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      const email = typeof profile?.email === "string" ? profile.email : "";
      // Só aceita e-mail confirmado pelo Google: é isso que permite ligar à conta existente com segurança.
      if (!account.providerAccountId || !email || profile?.email_verified !== true) return false;
      try {
        return await linkGoogleAccount(
          account.providerAccountId,
          email,
          typeof profile.name === "string" ? profile.name : null,
          typeof profile.given_name === "string" ? profile.given_name : null,
        );
      } catch (err) {
        console.error("google sign-in:", err);
        return false;
      }
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google") {
        // O id do token é sempre o do nosso usuário, nunca o do Google.
        const rows = await getDb()(`SELECT id FROM public.users WHERE google_id = $1 LIMIT 1`, [account.providerAccountId]);
        if (!rows[0]) throw new Error("Conta Google sem usuário correspondente");
        token.id = rows[0].id as string;
      } else if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      return session;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
});
