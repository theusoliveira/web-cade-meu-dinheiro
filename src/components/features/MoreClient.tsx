"use client";

import * as React from "react";
import { signOut, useSession } from "next-auth/react";
import { ChevronRight, LogOut, Moon, Bell } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { NAV_ITEMS, type NavKey } from "@/components/layout/AppSidebar";
import { useBusy } from "@/components/features/BusyProvider";
import { fetchDueAlerts } from "@/actions/alerts";

const THEME_KEY = "cmd_theme";

type Props = {
  displayName: string;
  active: NavKey;
  onNavigate: (key: NavKey) => void;
};

const rowClass =
  "flex w-full cursor-pointer items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-raised)]";
const iconWrap =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--foreground)]";

export function MoreClient({ displayName, active, onNavigate }: Props) {
  const busy = useBusy();
  const { data: session } = useSession();
  const [isDark, setIsDark] = React.useState(false);
  const [alertCount, setAlertCount] = React.useState(0);

  React.useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    let alive = true;
    fetchDueAlerts()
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

  const label = (displayName || session?.user?.name || "").trim();
  const email = session?.user?.email ?? "";
  const initials = label.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

  async function logout() {
    await busy.run(async () => {
      await signOut({ redirectTo: "/" });
    });
  }

  return (
    <div className="grid gap-6">
      <PageHeader eyebrow="Menu" title="Mais" />

      {/* Conta */}
      <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="flex items-center gap-3.5 px-4 py-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--accent-light)] text-base font-bold text-[var(--accent)]">
            {initials || "?"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold text-[var(--foreground)]">{label || "Usuário"}</p>
            {email && <p className="truncate text-sm text-[var(--muted)]">{email}</p>}
          </div>
        </div>
      </section>

      {/* Páginas */}
      <section>
        <p className="eyebrow mb-2 px-1">Páginas</p>
        <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          {NAV_ITEMS.map((item) => (
            <li key={item.key}>
              <button type="button" onClick={() => onNavigate(item.key)} className={rowClass} aria-current={item.key === active ? "page" : undefined}>
                <span className={`${iconWrap} ${item.key === active ? "!border-transparent bg-[var(--accent-light)] !text-[var(--accent)]" : ""}`}>
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[var(--foreground)]">{item.label}</span>
                {item.key === "alertas" && alertCount > 0 && (
                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">{alertCount}</span>
                )}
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
            <button type="button" onClick={() => onNavigate("alertas")} className={rowClass}>
              <span className={iconWrap}><Bell className="h-[18px] w-[18px]" aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-[var(--foreground)]">Notificações</span>
                <span className="block text-sm text-[var(--muted)]">
                  {alertCount > 0 ? `${alertCount} conta${alertCount !== 1 ? "s" : ""} a vencer` : "Tudo em dia"}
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
