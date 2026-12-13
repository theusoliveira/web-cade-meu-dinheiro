"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { User, LogOut } from "lucide-react";
import { useBusy } from "@/components/features/BusyProvider";

type Props = { displayName?: string; email?: string; onOpenProfile?: () => void };

export function UserMenu({ displayName, email = "", onOpenProfile }: Props) {
  const busy = useBusy();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const label = (displayName ?? "").trim();
  const initials = label
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  React.useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (!open) return;
      if (containerRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  async function logout() {
    setOpen(false);
    await busy.run(async () => {
      // Recarrega a página: limpa todo o estado em memória do cliente.
      await signOut({ redirectTo: "/" });
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] font-semibold text-sm text-[var(--foreground)] hover:bg-[var(--surface-raised)] transition-all"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu do usuário"
      >
        {initials || <User className="h-4 w-4" aria-hidden />}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-lg shadow-black/10 animate-scale-in"
        >
          <button
            role="menuitem"
            type="button"
            onClick={() => { setOpen(false); onOpenProfile?.(); }}
            className="flex w-full cursor-pointer items-center gap-3 border-b border-[var(--border)] px-4 py-4 text-left transition-colors hover:bg-[var(--surface-raised)]"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 font-bold text-[var(--accent)] text-sm">
              {initials || "?"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                {label || "Usuário"}
              </p>
              {email && (
                <p className="truncate text-xs text-[var(--muted)]">{email}</p>
              )}
              <p className="text-xs font-medium text-[var(--accent)]">Ver meu perfil</p>
            </div>
          </button>

          <div className="p-1">
            <button
              role="menuitem"
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2.5 cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              Sair da conta
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
