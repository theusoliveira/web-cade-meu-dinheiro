"use client";

import * as React from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { NAV_ITEMS } from "@/components/layout/AppSidebar";
import { updateUserSettings } from "@/actions/profile";
import { HIDEABLE_NAV_KEYS, type HideableNavKey, type UserProfile } from "@/lib/settings";

type Props = {
  profile: UserProfile;
  onProfileChange: (next: UserProfile) => void;
};

const cardClass = "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5";

function Feedback({ children }: { children: React.ReactNode }) {
  return <p role="alert" className="text-sm text-[var(--expense)]">{children}</p>;
}

function MenusSection({ profile, onProfileChange }: Props) {
  const [error, setError] = React.useState<string | null>(null);
  const hidden = React.useMemo(() => new Set<HideableNavKey>(profile.settings.hiddenNav), [profile.settings.hiddenNav]);
  const items = NAV_ITEMS.filter((i) => (HIDEABLE_NAV_KEYS as readonly string[]).includes(i.key));

  async function toggle(key: HideableNavKey, visible: boolean) {
    const prev = profile.settings;
    const nextHidden = HIDEABLE_NAV_KEYS.filter((k) => (k === key ? !visible : hidden.has(k)));
    setError(null);
    onProfileChange({ ...profile, settings: { hiddenNav: nextHidden } });
    try {
      await updateUserSettings({ hiddenNav: nextHidden });
    } catch (err) {
      console.error(err);
      onProfileChange({ ...profile, settings: prev });
      setError("Não foi possível salvar a preferência. Tente novamente.");
    }
  }

  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold">Menus visíveis</h2>
      <p className="mb-3 mt-1 text-xs text-[var(--muted)]">
        Escolha o que aparece no menu. Esconder uma página não apaga nenhum dado: ao ligar de novo, tudo continua lá. O Início sempre aparece.
      </p>
      <ul className="divide-y divide-[var(--border)]">
        {items.map((item) => {
          const visible = !hidden.has(item.key as HideableNavKey);
          return (
            <li key={item.key} className="flex items-center gap-3 py-2.5">
              <span className="text-[var(--muted)]">{item.icon}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--foreground)]">{item.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={visible}
                aria-label={`Mostrar ${item.label}`}
                onClick={() => toggle(item.key as HideableNavKey, !visible)}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${visible ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"}`}
              >
                <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${visible ? "translate-x-5" : "translate-x-0"}`} />
              </button>
            </li>
          );
        })}
      </ul>
      {error && <div className="mt-3"><Feedback>{error}</Feedback></div>}
    </section>
  );
}

export function SettingsClient({ profile, onProfileChange }: Props) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader eyebrow="Sistema" title="Configurações" description="Personalize o que aparece no sistema." />
      <MenusSection profile={profile} onProfileChange={onProfileChange} />
    </div>
  );
}
