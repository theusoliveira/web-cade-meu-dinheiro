"use client";

import * as React from "react";
import Image from "next/image";
import {
  LayoutDashboard,
  Receipt,
  Building2,
  BarChart3,
  Briefcase,
  TrendingUp,
  Shuffle,
  CreditCard,
  Settings,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import type { NavKey } from "@/lib/settings";

export type { NavKey };

export type NavItem = {
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
};

type Props = {
  active: NavKey;
  onChange: (next: NavKey) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  /** Quando true, renderiza sem as classes "hidden md:flex" — para o slide-over mobile */
  forMobile?: boolean;
  /** Páginas escondidas pelo usuário nas Configurações */
  hiddenKeys?: readonly NavKey[];
  /** Páginas do plano pago, quando o usuário está no grátis (mostram um cadeado) */
  lockedKeys?: readonly NavKey[];
};

export const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Início",
    shortLabel: "Início",
    icon: <LayoutDashboard className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "lancamentos",
    label: "Lançamentos",
    shortLabel: "Lanc.",
    icon: <Receipt className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "lancamentos_pj",
    label: "Lançamentos PJ",
    shortLabel: "Lanc. PJ",
    icon: <Building2 className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "distribuicao_pj",
    label: "Distribuição PJ",
    shortLabel: "Salário PJ",
    icon: <BarChart3 className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "distribuicao_clt",
    label: "Distribuição CLT",
    shortLabel: "Salário CLT",
    icon: <Briefcase className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "objetivos",
    label: "Objetivos",
    shortLabel: "Objetivos",
    icon: <TrendingUp className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "rebalanceador",
    label: "Rebalanceador",
    shortLabel: "Rebalanc.",
    icon: <Shuffle className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "controle",
    label: "Controle de Gastos",
    shortLabel: "Gastos",
    icon: <CreditCard className="h-[18px] w-[18px]" aria-hidden />,
  },
  {
    key: "configuracoes",
    label: "Configurações",
    shortLabel: "Config.",
    icon: <Settings className="h-[18px] w-[18px]" aria-hidden />,
  },
];

function LogoMark({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`flex items-center gap-2.5 ${collapsed ? "justify-center" : ""}`}>
      <Image src="/logo-mark.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 dark:hidden" priority />
      <Image src="/logo-mark-dark.png" alt="" width={36} height={36} className="h-9 w-9 hidden shrink-0 dark:block" priority />
      {!collapsed && (
        <div className="leading-tight">
          <p className="text-lg font-bold tracking-tight" style={{ color: "var(--sidebar-active-text)", fontFamily: "var(--font-heading)" }}>Cadê Meu</p>
          <p className="serif-accent text-sm" style={{ color: "var(--copper)" }}>Dinheiro?</p>
        </div>
      )}
    </div>
  );
}

export function AppSidebar({
  active,
  onChange,
  collapsed,
  onToggleCollapse,
  forMobile = false,
  hiddenKeys = [],
  lockedKeys = [],
}: Props) {
  const width = collapsed ? "md:w-[72px]" : "md:w-65";

  return (
    <>
      {/* Spacer — só no desktop */}
      {!forMobile && (
        <div className={`hidden md:block shrink-0 ${width} transition-[width] duration-200`} aria-hidden />
      )}

      {/* Sidebar */}
      <aside
        className={[
          forMobile
            ? "flex flex-col w-full h-full"
            : "hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:z-40 md:h-dvh md:transition-[width] md:duration-200",
          "border-r",
          forMobile ? "" : width,
        ].join(" ")}
        style={{
          backgroundColor: "var(--sidebar-bg)",
          borderColor: "var(--sidebar-border)",
        }}
      >
        {/* Header */}
        <div className={`flex items-center py-5 ${collapsed ? "justify-center px-3" : "px-4 justify-between"}`}>
          <LogoMark collapsed={collapsed} />
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="h-7 w-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{
                color: "var(--sidebar-text-muted)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor = "var(--sidebar-hover-bg)";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-text)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-text-muted)";
              }}
              aria-label="Minimizar menu"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="h-7 w-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{ color: "var(--sidebar-text-muted)" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor = "var(--sidebar-hover-bg)";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-text)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                (e.currentTarget as HTMLElement).style.color = "var(--sidebar-text-muted)";
              }}
              aria-label="Expandir menu"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

        {/* Divider */}
        <div className="mx-4 mb-3 h-px" style={{ backgroundColor: "var(--sidebar-border)" }} />

        {/* Nav */}
        <nav className={`flex-1 overflow-y-auto py-1 ${collapsed ? "px-2" : "px-3"}`}>

          <ul className="grid gap-0.5">
            {NAV_ITEMS.filter((item) => !hiddenKeys.includes(item.key)).map((item) => {
              const isActive = active === item.key;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => onChange(item.key)}
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={[
                      "w-full flex items-center rounded-xl transition-all duration-150 cursor-pointer",
                      collapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2.5",
                    ].join(" ")}
                    style={
                      isActive
                        ? {
                            backgroundColor: "var(--sidebar-active-bg)",
                            color: "var(--sidebar-active-text)",
                          }
                        : {
                            color: "var(--sidebar-text)",
                          }
                    }
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.backgroundColor = "var(--sidebar-hover-bg)";
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLElement).style.backgroundColor = "transparent";
                      }
                    }}
                  >
                    <span
                      style={{
                        color: isActive ? "var(--sidebar-active-icon)" : "var(--sidebar-text-muted)",
                      }}
                    >
                      {item.icon}
                    </span>
                    {!collapsed && (
                      <span className="text-[13px] font-semibold truncate">{item.label}</span>
                    )}
                    {!collapsed && lockedKeys.includes(item.key) && (
                      <Lock className="ml-auto h-3.5 w-3.5 shrink-0 opacity-60" aria-label="Plano pago" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Bottom */}
        <div className={`py-4 ${collapsed ? "px-2" : "px-4"}`}>
          <div className="h-px mb-4" style={{ backgroundColor: "var(--sidebar-border)" }} />
          {!collapsed && (
            <p
              className="text-[10px] text-center"
              style={{ color: "var(--sidebar-text-muted)" }}
            >
              © {new Date().getFullYear()} Cadê Meu Dinheiro?
            </p>
          )}
        </div>
      </aside>
    </>
  );
}