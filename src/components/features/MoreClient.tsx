"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { ChevronRight, LogOut, Moon, Bell, Lock } from "lucide-react";
import { isPaidNav } from "@/lib/plan";
import { NAV_ITEMS, type NavKey } from "@/components/layout/AppSidebar";
import { useBusy } from "@/components/features/BusyProvider";
import { fetchReminders } from "@/actions/reminders";
import { todayAsDateInputValue } from "@/lib/finance";
import { profileLabel, type UserProfile } from "@/lib/settings";

const THEME_KEY = "cmd_theme";

type Props = {
  profile: UserProfile;
  active: NavKey;
  onNavigate: (key: NavKey) => void;
};

const rowClass =
  "flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-raised)]";
const iconWrap =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--foreground)]";

export function MoreClient({ profile, active, onNavigate }: Props) {
  const busy = useBusy();
  const [isDark, setIsDark] = React.useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const [alertCount, setAlertCount] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    fetchReminders(todayAsDateInputValue())
      .then((d) => { if (alive) setAlertCount(d.length); })
      .catch(console.error);
    return () => { alive = false; };
  }, []);

  function toggleTheme() {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem(THEME_KEY, next ? "dark" : "light"); } catch { }
    setIsDark(next);
  }

  const label = profileLabel(profile);
  const email = profile.email;
  const hidden = profile.settings.hiddenNav as readonly NavKey[];
  const initials = label.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

  async function logout() {
    await busy.run(async () => {
      await signOut({ redirectTo: "/" });
    });
  }

  return (
    <div className="grid gap-6">
      {/* Conta */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <button type="button" onClick={() => onNavigate("perfil")} className={`${rowClass} !py-4`} aria-label="Meu perfil">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-light)] text-base font-bold text-[var(--accent)]">
            {initials || "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-[var(--foreground)]">{label || "Usuário"}</p>
            {email && <p className="truncate text-sm text-[var(--muted)]">{email}</p>}
            <p className="text-xs font-medium text-[var(--accent)]">Ver meu perfil</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-light)]" aria-hidden />
        </button>
      </section>

      {/* Páginas */}
      <section>
        <p className="eyebrow mb-2 px-1">Páginas</p>
        <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          {NAV_ITEMS.filter((item) => !hidden.includes(item.key)).map((item) => (
            <li key={item.key}>
              <button type="button" onClick={() => onNavigate(item.key)} className={rowClass} aria-current={item.key === active ? "page" : undefined}>
                <span className={`${iconWrap} ${item.key === active ? "!border-transparent bg-[var(--accent-light)] !text-[var(--accent)]" : ""}`}>
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[var(--foreground)]">{item.label}</span>
                {!profile.plan.isPro && isPaidNav(item.key) && <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--muted-light)]" aria-label="Plano pago" />}
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-light)]" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Preferências */}
      <section>
        <p className="eyebrow mb-2 px-1">Preferências</p>
        <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <li>
            <button type="button" onClick={() => onNavigate("dashboard")} className={rowClass}>
              <span className={iconWrap}><Bell className="h-[18px] w-[18px]" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-[var(--foreground)]">Notificações</span>
                <span className="block text-sm text-[var(--muted)]">
                  {alertCount > 0 ? `${alertCount} lembrete${alertCount !== 1 ? "s" : ""} pendente${alertCount !== 1 ? "s" : ""}` : "Tudo em dia"}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-light)]" aria-hidden />
            </button>
          </li>
          <li>
            <div className="flex items-center gap-3.5 px-4 py-3.5">
              <span className={iconWrap}><Moon className="h-[18px] w-[18px]" aria-hidden /></span>
              <span className="min-w-0 flex-1 text-[15px] font-medium text-[var(--foreground)]">Modo escuro</span>
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Modo escuro"
                onClick={toggleTheme}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${isDark ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"}`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${isDark ? "translate-x-5" : "translate-x-0"}`}
                />
              </button>
            </div>
          </li>
        </ul>
      </section>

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
