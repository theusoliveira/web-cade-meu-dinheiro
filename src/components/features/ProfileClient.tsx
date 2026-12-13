"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PageHeader } from "@/components/ui/PageHeader";
import { useBusy } from "@/components/features/BusyProvider";
import {
  changeEmail,
  changePassword,
  updateProfileNames,
} from "@/actions/profile";
import type { UserProfile } from "@/lib/settings";

type Props = {
  profile: UserProfile;
  onProfileChange: (next: UserProfile) => void;
};

const cardClass = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5";

function Feedback({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <p role={ok ? "status" : "alert"} className={`text-sm ${ok ? "text-[var(--accent)]" : "text-[var(--expense)]"}`}>
      {children}
    </p>
  );
}

// ─── Dados da conta ───────────────────────────────────────────────────────────

function NamesSection({ profile, onProfileChange }: Props) {
  const [fullName, setFullName] = React.useState(profile.fullName);
  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  const dirty = fullName.trim() !== profile.fullName || displayName.trim() !== profile.displayName;

  async function save() {
    if (!fullName.trim()) return setMsg({ ok: false, text: "Informe o nome completo." });
    setSaving(true);
    setMsg(null);
    try {
      const saved = await updateProfileNames(fullName, displayName);
      onProfileChange({ ...profile, ...saved });
      setFullName(saved.fullName);
      setDisplayName(saved.displayName);
      setMsg({ ok: true, text: "Dados salvos." });
    } catch (err) {
      console.error(err);
      setMsg({ ok: false, text: "Não foi possível salvar. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-4 text-sm font-semibold">Dados da conta</h2>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Input label="Nome completo" value={fullName} maxLength={120} onChange={(e) => setFullName(e.target.value)} />
        <Input
          label="Nome de exibição"
          hint="É como o sistema chama você."
          value={displayName}
          maxLength={60}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <Input label="CPF" value={profile.cpfMasked || "—"} readOnly disabled hint="O CPF não pode ser alterado." />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? "Salvando…" : "Salvar"}
        </Button>
        {msg && <Feedback ok={msg.ok}>{msg.text}</Feedback>}
      </div>
    </section>
  );
}

function EmailSection({ profile, onProfileChange }: Props) {
  const [editing, setEditing] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  function cancel() {
    setEditing(false);
    setEmail("");
    setPassword("");
    setMsg(null);
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await changeEmail(email, password);
      if (!res.ok) return setMsg({ ok: false, text: res.error });
      onProfileChange({ ...profile, email: res.data!.email });
      setEditing(false);
      setEmail("");
      setPassword("");
      setMsg({ ok: true, text: "E-mail alterado. Use o novo e-mail no próximo login." });
    } catch (err) {
      console.error(err);
      setMsg({ ok: false, text: "Não foi possível alterar. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cardClass}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">E-mail de acesso</h2>
        {!editing && (
          <Button variant="secondary" size="sm" onClick={() => { setMsg(null); setEditing(true); }}>
            Alterar e-mail
          </Button>
        )}
      </div>

      {!editing ? (
        <div className="grid gap-2">
          <p className="break-all text-sm text-[var(--foreground)]">{profile.email}</p>
          {msg && <Feedback ok={msg.ok}>{msg.text}</Feedback>}
        </div>
      ) : (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Input label="Novo e-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            hint="Confirmamos com a sua senha."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button onClick={save} disabled={saving || !email.trim() || !password}>
              {saving ? "Salvando…" : "Confirmar"}
            </Button>
            <Button variant="secondary" onClick={cancel} disabled={saving}>Cancelar</Button>
            {msg && <Feedback ok={msg.ok}>{msg.text}</Feedback>}
          </div>
        </div>
      )}
    </section>
  );
}

function PasswordSection() {
  const [current, setCurrent] = React.useState("");
  const [next, setNext] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    if (next.length < 8) return setMsg({ ok: false, text: "A nova senha precisa ter pelo menos 8 caracteres." });
    if (next !== confirm) return setMsg({ ok: false, text: "A confirmação não confere com a nova senha." });
    setSaving(true);
    setMsg(null);
    try {
      const res = await changePassword(current, next);
      if (!res.ok) return setMsg({ ok: false, text: res.error });
      setCurrent("");
      setNext("");
      setConfirm("");
      setMsg({ ok: true, text: "Senha alterada." });
    } catch (err) {
      console.error(err);
      setMsg({ ok: false, text: "Não foi possível alterar. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cardClass}>
      <h2 className="mb-4 text-sm font-semibold">Alterar senha</h2>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <Input label="Senha atual" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        <Input label="Nova senha" type="password" autoComplete="new-password" hint="De 8 a 72 caracteres." value={next} onChange={(e) => setNext(e.target.value)} />
        <Input label="Confirmar nova senha" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <div className="mt-4 flex items-center gap-3">
        <Button onClick={save} disabled={saving || !current || !next || !confirm}>
          {saving ? "Salvando…" : "Alterar senha"}
        </Button>
        {msg && <Feedback ok={msg.ok}>{msg.text}</Feedback>}
      </div>
    </section>
  );
}

// ─── Tela ─────────────────────────────────────────────────────────────────────

export function ProfileClient({ profile, onProfileChange }: Props) {
  const busy = useBusy();

  async function logout() {
    await busy.run(async () => {
      await signOut({ redirectTo: "/" });
    });
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader eyebrow="Conta" title="Meu perfil" description="Seus dados de acesso." />
      <NamesSection profile={profile} onProfileChange={onProfileChange} />
      <EmailSection profile={profile} onProfileChange={onProfileChange} />
      <PasswordSection />
      <button
        type="button"
        onClick={logout}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 text-[15px] font-semibold text-[var(--expense)] transition-colors hover:bg-[var(--surface-raised)]"
      >
        <LogOut className="h-[18px] w-[18px]" aria-hidden />
        Sair da conta
      </button>
    </div>
  );
}
