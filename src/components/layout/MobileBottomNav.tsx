"use client";

import * as React from "react";
import { LayoutDashboard, Receipt, CreditCard, Menu } from "lucide-react";
import type { NavKey } from "@/components/layout/AppSidebar";

export type MobileNavValue = NavKey | "mais";

const ITEMS: { key: MobileNavValue; label: string; icon: React.ReactNode }[] = [
  { key: "dashboard", label: "Início", icon: <LayoutDashboard className="h-5 w-5" aria-hidden /> },
  { key: "lancamentos", label: "Lançamentos", icon: <Receipt className="h-5 w-5" aria-hidden /> },
  { key: "controle", label: "Controle", icon: <CreditCard className="h-5 w-5" aria-hidden /> },
  { key: "mais", label: "Mais", icon: <Menu className="h-5 w-5" aria-hidden /> },
];

export const MOBILE_NAV_KEYS: MobileNavValue[] = ITEMS.map((i) => i.key);

type Props = {
  /** Item destacado; páginas fora da barra destacam "mais" */
  active: MobileNavValue;
  onSelect: (key: MobileNavValue) => void;
  /** Páginas escondidas pelo usuário nas Configurações */
  hiddenKeys?: readonly NavKey[];
};

export function MobileBottomNav({ active, onSelect, hiddenKeys = [] }: Props) {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 md:hidden"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
    >
      <div className="flex w-full max-w-md items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.35)]">
        {ITEMS.filter((item) => item.key === "mais" || !hiddenKeys.includes(item.key as NavKey)).map((item) => {
          const isActive = item.key === active;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full px-1 py-2 text-[11px] font-semibold transition-colors ${
                isActive
                  ? "bg-[var(--accent-light)] text-[var(--accent)]"
                  : "text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {item.icon}
              <span className="max-w-full truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
