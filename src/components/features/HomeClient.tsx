"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { AppSidebar, type NavKey } from "@/components/layout/AppSidebar";
import { MobileBottomNav, MOBILE_NAV_KEYS, type MobileNavValue } from "@/components/layout/MobileBottomNav";
import { UserMenu } from "@/components/layout/UserMenu";
import type { ReminderRecord } from "@/actions/reminders";
import { NotificationBell } from "@/components/features/NotificationBell";
import { todayAsDateInputValue, type EntryKind, type FinanceEntry } from "@/lib/finance";
import { useCardEntries } from "@/hooks/useCardEntries";
import { useMonthlyEntries } from "@/hooks/useMonthlyEntries";
import { profileLabel, type UserProfile } from "@/lib/settings";
import { PAID_NAV_KEYS, isPaidNav } from "@/lib/plan";
import { PaidFeatureNotice } from "@/components/features/PaidFeatureNotice";
import { TrialOfferDialog } from "@/components/features/TrialOfferDialog";

const EntriesClient = dynamic(
  () => import("@/components/features/EntriesClient").then((m) => m.EntriesClient),
  { loading: () => <SectionFallback /> },
);
const CardControlClient = dynamic(
  () => import("@/components/features/CardControlClient").then((m) => m.CardControlClient),
  { loading: () => <SectionFallback /> },
);
const AddEntryDialog = dynamic(
  () => import("@/components/features/AddEntryDialog").then((m) => m.AddEntryDialog),
);
const SalaryDistributionClient = dynamic(
  () => import("@/components/features/SalaryDistributionClient").then((m) => m.SalaryDistributionClient),
  { loading: () => <SectionFallback /> },
);
const CltDistributionClient = dynamic(
  () => import("@/components/features/CltDistributionClient").then((m) => m.CltDistributionClient),
  { loading: () => <SectionFallback /> },
);
const RebalanceClient = dynamic(
  () => import("@/components/features/RebalanceClient").then((m) => m.RebalanceClient),
  { loading: () => <SectionFallback /> },
);
const ObjectivesClient = dynamic(
  () => import("@/components/features/ObjectivesClient").then((m) => m.ObjectivesClient),
  { loading: () => <SectionFallback /> },
);
const DashboardClient = dynamic(
  () => import("@/components/features/DashboardClient").then((m) => m.DashboardClient),
  { loading: () => <SectionFallback /> },
);
const MoreClient = dynamic(
  () => import("@/components/features/MoreClient").then((m) => m.MoreClient),
  { loading: () => <SectionFallback /> },
);
const SettingsClient = dynamic(
  () => import("@/components/features/SettingsClient").then((m) => m.SettingsClient),
  { loading: () => <SectionFallback /> },
);
const ProfileClient = dynamic(
  () => import("@/components/features/ProfileClient").then((m) => m.ProfileClient),
  { loading: () => <SectionFallback /> },
);
const MobileActionSheet = dynamic(
  () => import("@/components/features/MobileActionSheet").then((m) => m.MobileActionSheet),
);

const TAB_TITLES: Record<NavKey, string> = {
  dashboard: "Início",
  lancamentos: "Lançamentos Pessoais",
  lancamentos_pj: "Lançamentos PJ",
  distribuicao_pj: "Distribuição de Salário PJ",
  distribuicao_clt: "Distribuição de Salário CLT",
  controle: "Controle de Gastos",
  objetivos: "Objetivos",
  rebalanceador: "Rebalanceador de Carteira",
  perfil: "Meu perfil",
  configuracoes: "Configurações",
};

const TAB_DESCRIPTIONS: Record<NavKey, string> = {
  dashboard: "Visão geral das suas finanças",
  lancamentos: "Acompanhe suas receitas, despesas e investimentos",
  lancamentos_pj: "Gerencie as finanças da sua empresa",
  distribuicao_pj: "Planeje a distribuição do seu faturamento",
  distribuicao_clt: "Planeje a distribuição do seu salário CLT",
  controle: "Controle os gastos do cartão de crédito",
  objetivos: "Veja quando cada objetivo será concluído com base em aporte e taxa",
  rebalanceador: "Defina o percentual ideal por classe e veja onde comprar",
  perfil: "Seus dados de acesso",
  configuracoes: "Personalize o que aparece no sistema",
};

function SectionFallback() {
  return (
    <div className="grid gap-4">
      <div className="skeleton h-40 w-full rounded-2xl" />
      <div className="skeleton h-64 w-full rounded-2xl" />
    </div>
  );
}

export function HomeClient({ initialProfile, checkoutReturn = false }: { initialProfile: UserProfile; checkoutReturn?: boolean }) {
  const [profile, setProfile] = React.useState(initialProfile);
  const displayName = profileLabel(profile);
  const hiddenKeys = profile.settings.hiddenNav as readonly NavKey[];
  // A oferta do teste aparece toda vez que a pessoa entra, até ela aceitar.
  const [trialOfferClosed, setTrialOfferClosed] = React.useState(false);
  const [month, setMonth] = React.useState(() => todayAsDateInputValue().slice(0, 7));
  const [requestedTab, setActiveTab] = React.useState<NavKey>(checkoutReturn ? "configuracoes" : "dashboard");
  // Se a página atual foi escondida nas Configurações, volta para o Início.
  const activeTab: NavKey = hiddenKeys.includes(requestedTab) ? "dashboard" : requestedTab;
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [kind, setKind] = React.useState<EntryKind>("income");
  const [editing, setEditing] = React.useState<FinanceEntry | null>(null);

  // Páginas do plano pago ficam bloqueadas no plano grátis (o servidor também confere).
  const locked = !profile.plan.isPro && isPaidNav(activeTab);
  const lockedKeys = (profile.plan.isPro ? [] : PAID_NAV_KEYS) as readonly NavKey[];

  const isBusinessTab = activeTab === "lancamentos_pj";
  const isMonthlyTab = activeTab === "lancamentos" || isBusinessTab;
  const showFAB = (isMonthlyTab || activeTab === "controle") && !moreOpen && !locked;

  const personalMonthlyEntries = useMonthlyEntries(month, activeTab === "lancamentos", "personal");
  const businessMonthlyEntries = useMonthlyEntries(month, isBusinessTab && !locked, "business");
  const cardEntries = useCardEntries(activeTab === "controle" && !locked);

  const activeMonthlyEntries = isBusinessTab ? businessMonthlyEntries : personalMonthlyEntries;
  const visibleEntries = activeTab === "controle" ? cardEntries.entries : activeMonthlyEntries.visibleEntries;
  const onSubmit = activeTab === "controle" ? cardEntries.upsertEntry : activeMonthlyEntries.upsertEntry;

  React.useEffect(() => {
    try {
      if (window.localStorage.getItem("sidebar_collapsed") === "1") setSidebarCollapsed(true);
    } catch { }
  }, []);

  const toggleSidebarCollapsed = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("sidebar_collapsed", next ? "1" : "0"); } catch { }
      return next;
    });
  }, []);


  function openDialog(nextKind: EntryKind) {
    setKind(nextKind);
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(entry: FinanceEntry) {
    if (entry.isAutoCarryover) return;
    setKind(entry.kind);
    setEditing(entry);
    setDialogOpen(true);
  }

  function handleMobileSelect(key: MobileNavValue) {
    if (key === "mais") {
      setDialogOpen(false);
      setEditing(null);
      setMoreOpen(true);
    } else {
      handleTabChange(key);
    }
  }

  function goToReminder(r: ReminderRecord) {
    setMonth(r.dueDate.slice(0, 7));
    handleTabChange(r.scope === "business" ? "lancamentos_pj" : "lancamentos");
  }

  function handleTabChange(tab: NavKey) {
    if (tab !== activeTab) {
      setDialogOpen(false);
      setEditing(null);
    }
    setActiveTab(tab);
    setMoreOpen(false);
  }

  return (
    <div className="min-h-[100dvh] bg-[var(--background)] text-[var(--foreground)]">
      <div className="flex min-h-[100dvh]">
        {/* Desktop sidebar */}
        <AppSidebar
          active={activeTab}
          onChange={handleTabChange}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebarCollapsed}
          mobileOpen={false}
          onMobileClose={() => { }}
          hiddenKeys={hiddenKeys}
          lockedKeys={lockedKeys}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="sticky top-0 z-40 hidden border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur md:block">
            <div
              className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
              style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)", paddingBottom: "14px" }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-[var(--foreground)] leading-tight" style={{ fontFamily: "var(--font-heading)" }}>
                    {TAB_TITLES[activeTab]}
                  </p>
                  <p className="truncate text-xs text-[var(--muted)] leading-tight mt-0.5">
                    {TAB_DESCRIPTIONS[activeTab]}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <NotificationBell key={hiddenKeys.join(",")} onNavigateReminder={goToReminder} />
                <ThemeToggle />
                <UserMenu displayName={displayName} email={profile.email} onOpenProfile={() => handleTabChange("perfil")} />
              </div>
            </div>
          </header>

          {/* Main */}
          <main
            className="w-full flex-1 px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)] sm:px-6 md:pt-6 md:pb-[calc(env(safe-area-inset-bottom)+2rem)] lg:px-8"
          >
            <div className="mx-auto w-full max-w-7xl">
              {moreOpen && (
                <div className="md:hidden">
                  <MoreClient profile={profile} active={activeTab} onNavigate={handleTabChange} />
                </div>
              )}

              {locked ? (
                <div className={moreOpen ? "hidden md:block" : undefined}>
                  <PaidFeatureNotice title={TAB_TITLES[activeTab]} onSeePlan={() => handleTabChange("configuracoes")} />
                </div>
              ) : (
              <div className={moreOpen ? "hidden md:block" : undefined}>
              {activeTab === "dashboard" && (
                <DashboardClient
                  displayName={displayName}
                  onNavigateReminder={goToReminder}
                  onNavigateObjectives={() => handleTabChange("objetivos")}
                />
              )}

              {isMonthlyTab && (
                <EntriesClient
                  month={month}
                  setMonth={setMonth}
                  entries={visibleEntries}
                  openDialog={openDialog}
                  onEdit={openEdit}
                  isPJ={isBusinessTab}
                  onDelete={(entry) => {
                    const isFixedVirtual = Boolean(entry.isVirtualFixed && entry.fixedEntryId);
                    const ok = window.confirm(
                      isFixedVirtual
                        ? `Excluir este lançamento fixo?\n\n${entry.description}`
                        : `Excluir este lançamento?\n\n${entry.description} — ${entry.value}`,
                    );
                    if (ok) activeMonthlyEntries.deleteEntry(entry);
                  }}
                  title={isBusinessTab ? "Lançamentos PJ" : "Lançamentos"}
                  description={
                    isBusinessTab
                      ? "Registre entradas, saídas e investimentos da conta PJ."
                      : "Registre receitas, despesas e investimentos do mês."
                  }
                />
              )}

              {activeTab === "controle" && (
                <CardControlClient
                  entries={visibleEntries}
                  openDialog={(entryKind) => openDialog(entryKind)}
                  onEdit={openEdit}
                  onDelete={(entry) => {
                    const ok = window.confirm(
                      `Excluir este lançamento do cartão?\n\n${entry.description} — ${entry.value}`,
                    );
                    if (ok) cardEntries.removeEntry(entry);
                  }}
                  onDeleteAll={cardEntries.removeAll}
                  onDeleteSelected={cardEntries.removeSelected}
                />
              )}

              {activeTab === "distribuicao_pj" && <SalaryDistributionClient />}
              {activeTab === "distribuicao_clt" && <CltDistributionClient />}
              {activeTab === "objetivos" && <ObjectivesClient />}
              {activeTab === "rebalanceador" && <RebalanceClient />}
              {activeTab === "configuracoes" && <SettingsClient profile={profile} onProfileChange={setProfile} checkoutReturn={checkoutReturn} />}
              {activeTab === "perfil" && <ProfileClient profile={profile} onProfileChange={setProfile} />}

              </div>
              )}

              {dialogOpen && (
                <AddEntryDialog
                  open={dialogOpen}
                  kind={kind}
                  allowFixed={isMonthlyTab}
                  excludeCategories={isMonthlyTab ? ["Saldo"] : undefined}
                  kinds={activeTab === "controle" ? ["expense", "income"] : undefined}
                  allowReminder={isMonthlyTab}
                  onClose={() => { setDialogOpen(false); setEditing(null); }}
                  initial={editing}
                  onSubmit={onSubmit}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      {profile.plan.trialAvailable && !trialOfferClosed && (
        <TrialOfferDialog
          onClose={() => setTrialOfferClosed(true)}
          onStarted={(plan) => { setProfile((p) => ({ ...p, plan })); setTrialOfferClosed(true); }}
        />
      )}

      <MobileBottomNav
        active={moreOpen || !MOBILE_NAV_KEYS.includes(activeTab) ? "mais" : activeTab}
        onSelect={handleMobileSelect}
        hiddenKeys={hiddenKeys}
      />

      {/* FAB */}
      {showFAB && (
        <MobileActionSheet
          activeTab={activeTab}
          onSelectEntry={openDialog}
        />
      )}
    </div>
  );
}
