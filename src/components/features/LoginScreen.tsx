"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useBusy } from "@/components/features/BusyProvider";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function onlyDigits(v: string) {
  return v.replace(/\D/g, "");
}

function maskCPF(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3-$4");
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function EyeIcon({ open }: { open: boolean }) {
  return open ? <Eye className="h-4 w-4" aria-hidden /> : <EyeOff className="h-4 w-4" aria-hidden />;
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <Input
      type={show ? "text" : "password"}
      label={label}
      placeholder={placeholder ?? "••••••"}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      autoComplete={autoComplete}
      rightIcon={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          tabIndex={-1}
        >
          <EyeIcon open={show} />
        </button>
      }
    />
  );
}

function AlertBanner({ type, message }: { type: "error" | "success"; message: string }) {
  const styles =
    type === "error"
      ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300"
      : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300";

  const icon =
    type === "error" ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
    ) : (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
    );

  return (
    <div className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${styles}`}>
      {icon}
      <p className="text-sm">{message}</p>
    </div>
  );
}

// ─── LoginScreen ─────────────────────────────────────────────────────────────────

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3a7.2 7.2 0 0 1-10.7-3.77H1.34v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.36 14.32a7.2 7.2 0 0 1 0-4.64v-3.1H1.34a12 12 0 0 0 0 10.84l4.02-3.1Z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.34 6.58l4.02 3.1A7.2 7.2 0 0 1 12 4.75Z" />
    </svg>
  );
}

const AUTH_ERRORS: Record<string, string> = {
  AccessDenied: "Não foi possível entrar com o Google. Confirme que o e-mail da sua conta Google está verificado e tente de novo.",
};

export function LoginScreen({ googleEnabled = false, authError = null }: { googleEnabled?: boolean; authError?: string | null }) {
  const router = useRouter();

  const [mode, setMode] = React.useState<"login" | "signup">("login");

  // Signup fields
  const [fullName, setFullName] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [cpf, setCpf] = React.useState("");

  // Shared fields
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [error, setError] = React.useState<string | null>(
    authError ? (AUTH_ERRORS[authError] ?? "Não foi possível entrar. Tente novamente.") : null,
  );
  const [message, setMessage] = React.useState<string | null>(null);

  const { run, isBusy } = useBusy();

  function switchMode(next: "login" | "signup") {
    setMode(next);
    setError(null);
    setMessage(null);
    setPassword("");
    setConfirmPassword("");
  }

  function goToLogin(withMessage?: string) {
    switchMode("login");
    setMessage(withMessage ?? null);
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim()) return setError("Informe seu e-mail.");
    if (!password) return setError("Informe sua senha.");

    await run(async () => {
      const result = await signIn("credentials", { email: email.trim(), password, redirect: false });
      if (result?.error) setError("E-mail ou senha incorretos.");
      else router.refresh();
    });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const cpfDigits = onlyDigits(cpf);
    if (!fullName.trim()) return setError("Informe seu nome completo.");
    if (!displayName.trim()) return setError("Informe como quer ser chamado.");
    if (!email.trim()) return setError("Informe seu e-mail.");
    if (cpfDigits && cpfDigits.length !== 11) return setError("CPF inválido (precisa ter 11 dígitos).");
    if (!password || password.length < 8) return setError("A senha precisa ter pelo menos 8 caracteres.");
    if (password !== confirmPassword) return setError("As senhas não conferem.");

    await run(async () => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          displayName: displayName.trim(),
          cpf: cpfDigits || undefined,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error ?? "Erro ao criar conta. Tente novamente.");
        return;
      }
      goToLogin("Conta criada com sucesso! Agora faça login.");
    });
  }

  return (
    <div className="min-h-[100dvh] flex bg-[var(--background)]">
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[380px]">

          {/* Logo */}
          <div className="mb-8 flex flex-col items-center text-center">
            <Image src="/logo-mark.png" alt="" width={64} height={64} className="mb-4 h-16 w-16 shrink-0 dark:hidden" priority />
            <Image src="/logo-mark-dark.png" alt="" width={64} height={64} className="mb-4 h-16 w-16 hidden shrink-0 dark:block" priority />
            <h1 className="text-xl font-bold text-[var(--foreground)]">Cadê meu dinheiro?</h1>
          </div>

          {/* Heading */}
          <div className="mb-5 text-center">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">
              {mode === "login" ? "Bem-vindo de volta" : "Criar conta"}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {mode === "login"
                ? "Entre com seu e-mail e senha para continuar."
                : "Preencha os dados abaixo para criar sua conta."}
            </p>
          </div>

          {/* Card */}
          <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
            <div className="p-6">
              {googleEnabled && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    className="w-full gap-2.5"
                    loading={isBusy}
                    onClick={() => run(async () => { await signIn("google", { redirectTo: "/" }); })}
                  >
                    <GoogleLogo />
                    {mode === "login" ? "Entrar com o Google" : "Continuar com o Google"}
                  </Button>
                  <div className="my-5 flex items-center gap-3 text-xs text-[var(--muted-light)]">
                    <span className="h-px flex-1 bg-[var(--border)]" />
                    ou
                    <span className="h-px flex-1 bg-[var(--border)]" />
                  </div>
                </>
              )}
              {mode === "login" ? (
                <form onSubmit={handleSignIn} className="grid gap-4">
                  <Input
                    type="email"
                    label="E-mail"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                  />
                  <PasswordField
                    label="Senha"
                    value={password}
                    onChange={setPassword}
                    placeholder="Sua senha"
                    autoComplete="current-password"
                  />

                  {error && <AlertBanner type="error" message={error} />}
                  {message && <AlertBanner type="success" message={message} />}

                  <Button type="submit" loading={isBusy} className="w-full mt-1">
                    Entrar
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleSignUp} className="grid gap-3.5">
                  <Input
                    type="text"
                    label="Nome completo"
                    placeholder="João da Silva"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    autoFocus
                  />
                  <Input
                    type="text"
                    label="Como quer ser chamado"
                    placeholder="João"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                  <Input
                    type="text"
                    label="CPF (opcional)"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(maskCPF(e.target.value))}
                    inputMode="numeric"
                  />
                  <Input
                    type="email"
                    label="E-mail"
                    placeholder="seu@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                  <PasswordField
                    label="Senha"
                    value={password}
                    onChange={setPassword}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                  />
                  <PasswordField
                    label="Confirmar senha"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                    placeholder="Repita a senha"
                    autoComplete="new-password"
                  />

                  {error && <AlertBanner type="error" message={error} />}

                  <Button type="submit" loading={isBusy} className="w-full mt-1">
                    Criar conta
                  </Button>
                </form>
              )}
            </div>
          </div>

          {/* Mode switcher */}
          <p className="mt-5 text-center text-sm text-[var(--muted)]">
            {mode === "login" ? "Ainda não tem conta? " : "Já tem uma conta? "}
            <button
              type="button"
              onClick={() => switchMode(mode === "login" ? "signup" : "login")}
              className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 cursor-pointer transition-colors"
            >
              {mode === "login" ? "Criar conta" : "Entrar"}
            </button>
          </p>

          <p className="mt-4 text-center text-xs text-[var(--muted-light)]">
            Seus dados são armazenados com segurança e nunca compartilhados.
          </p>
          <p className="mt-2 text-center text-xs text-[var(--muted-light)]">
            Ao continuar, você concorda com os{" "}
            <a href="/termos" className="underline hover:text-[var(--foreground)]">Termos de uso</a> e a{" "}
            <a href="/privacidade" className="underline hover:text-[var(--foreground)]">Política de privacidade</a>.
          </p>
        </div>
      </div>
    </div>
  );
}