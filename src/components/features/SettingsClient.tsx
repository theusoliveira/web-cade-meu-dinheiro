"use client";

import * as React from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { NAV_ITEMS } from "@/components/layout/AppSidebar";
import { fetchCurrentProfile, updateUserSettings } from "@/actions/profile";
import { cancelMySubscription, startCheckout } from "@/actions/billing";
import { formatCurrencyBRL } from "@/lib/finance/format";
import { Button } from "@/components/ui/Button";
import { startFreeTrial } from "@/actions/subscription";
import { PLAN_OPTIONS, TRIAL_DAYS, type PlanInfo } from "@/lib/plan";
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

const CYCLE_LABEL = { monthly: "mensal", quarterly: "trimestral", annual: "anual" } as const;

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function SubscriptionSection({ plan, onTrialStarted }: { plan: PlanInfo; onTrialStarted: (plan: PlanInfo) => void }) {
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function startTrial() {
    setStarting(true);
    setError(null);
    try {
      const res = await startFreeTrial();
      if (res.ok) onTrialStarted(res.plan);
      else setError(res.error);
    } catch (err) {
      console.error(err);
      setError("Não foi possível iniciar o teste. Tente novamente.");
    } finally {
      setStarting(false);
    }
  }

  let title: string;
  let detail: string;
  if (plan.source === "lifetime") {
    title = "Plano vitalício";
    detail = "Todos os recursos liberados, sem cobrança.";
  } else if (plan.source === "subscription") {
    const cycle = plan.cycle ? ` ${CYCLE_LABEL[plan.cycle]}` : "";
    title = `Plano pago${cycle}`;
    detail = plan.cancelAtPeriodEnd
      ? `Assinatura cancelada. Você mantém o acesso até ${fmtDate(plan.until!)}.`
      : `Próxima renovação em ${fmtDate(plan.until!)}.`;
  } else if (plan.source === "trial") {
    title = "Teste grátis";
    detail = `Todos os recursos liberados até ${fmtDate(plan.until!)}.`;
  } else {
    title = "Plano grátis";
    detail = "Início, Lançamentos e Objetivos. Os demais recursos são do plano pago.";
  }
  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold">Assinatura</h2>
      <p className="mt-3 text-base font-semibold text-[var(--foreground)]">{title}</p>
      <p className="mt-0.5 text-sm text-[var(--muted)]">{detail}</p>
      {plan.trialAvailable && (
        <div className="mt-4">
          <Button onClick={startTrial} disabled={starting}>
            {starting ? "Iniciando…" : `Começar meus ${TRIAL_DAYS} dias grátis`}
          </Button>
          <p className="mt-2 text-xs text-[var(--muted)]">Sem cartão. Os dias só contam a partir de agora.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-[var(--expense)]">{error}</p>}
    </section>
  );
}

function PlansSection({ profile, onProfileChange, checkoutReturn }: Props & { checkoutReturn: boolean }) {
  const plan = profile.plan;
  const [busyCycle, setBusyCycle] = React.useState<string | null>(null);
  const [cancelling, setCancelling] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [waiting, setWaiting] = React.useState(checkoutReturn);
  const profileRef = React.useRef(profile);
  const changeRef = React.useRef(onProfileChange);
  React.useEffect(() => {
    profileRef.current = profile;
    changeRef.current = onProfileChange;
  });

  const isActive = plan.source === "subscription" && !plan.cancelAtPeriodEnd;

  // Ao voltar do checkout, o pagamento é confirmado por webhook: consulta até o plano mudar.
  React.useEffect(() => {
    if (!checkoutReturn || plan.source === "subscription") return;
    let alive = true;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const fresh = await fetchCurrentProfile().catch(() => null);
      if (!alive) return;
      if (fresh?.plan.source === "subscription") {
        changeRef.current({ ...profileRef.current, plan: fresh.plan });
        setWaiting(false);
        clearInterval(timer);
      } else if (tries >= 20) {
        setWaiting(false);
        clearInterval(timer);
      }
    }, 3000);
    return () => { alive = false; clearInterval(timer); };
  }, [checkoutReturn, plan.source]);

  async function subscribe(cycle: string) {
    setBusyCycle(cycle);
    setError(null);
    try {
      const res = await startCheckout(cycle);
      if (res.ok) window.location.assign(res.url);
      else { setError(res.error); setBusyCycle(null); }
    } catch (err) {
      console.error(err);
      setError("Não foi possível iniciar a assinatura. Tente novamente.");
      setBusyCycle(null);
    }
  }

  async function cancel() {
    if (!window.confirm("Cancelar a assinatura? Você mantém o acesso até o fim do período já pago e não será cobrado de novo.")) return;
    setCancelling(true);
    setError(null);
    try {
      const res = await cancelMySubscription();
      if (res.ok) onProfileChange({ ...profile, plan: res.plan });
      else setError(res.error);
    } catch (err) {
      console.error(err);
      setError("Não foi possível cancelar. Tente novamente.");
    } finally {
      setCancelling(false);
    }
  }

  if (plan.source === "lifetime") return null;

  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold">{isActive ? "Gerenciar assinatura" : "Planos"}</h2>

      {waiting && plan.source !== "subscription" && (
        <p role="status" className="mt-3 rounded-xl bg-[var(--surface-raised)] px-4 py-3 text-sm text-[var(--muted)]">
          Confirmando o seu pagamento… isso leva alguns segundos.
        </p>
      )}

      {isActive ? (
        <div className="mt-3">
          <p className="text-sm text-[var(--muted)]">
            A renovação é automática. Cancelando, você mantém o acesso até o fim do período já pago.
          </p>
          <Button variant="secondary" className="mt-4" onClick={cancel} disabled={cancelling}>
            {cancelling ? "Cancelando…" : "Cancelar assinatura"}
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-4 mt-1 text-xs text-[var(--muted)]">
            Todos os recursos liberados. Pague com cartão de crédito ou Pix. A renovação é automática e você cancela quando quiser.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {PLAN_OPTIONS.map((o) => (
              <div key={o.cycle} className="flex flex-col rounded-xl border border-[var(--border)] p-4">
                <p className="text-sm font-semibold text-[var(--foreground)]">{o.label}</p>
                <p className="mt-2 text-xl font-bold text-[var(--foreground)]">{formatCurrencyBRL(o.priceCents / 100)}</p>
                <p className="text-xs text-[var(--muted)]">
                  {o.months === 1 ? "por mês" : `por ${o.months} meses · ${formatCurrencyBRL(o.priceCents / 100 / o.months)}/mês`}
                </p>
                <Button className="mt-4" onClick={() => subscribe(o.cycle)} disabled={busyCycle !== null}>
                  {busyCycle === o.cycle ? "Abrindo…" : "Assinar"}
                </Button>
              </div>
            ))}
          </div>
        </>
      )}
      {error && <div className="mt-3"><Feedback>{error}</Feedback></div>}
    </section>
  );
}

export function SettingsClient({ profile, onProfileChange, checkoutReturn = false }: Props & { checkoutReturn?: boolean }) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader eyebrow="Sistema" title="Configurações" description="Sua assinatura e a personalização do sistema." />
      <SubscriptionSection plan={profile.plan} onTrialStarted={(plan) => onProfileChange({ ...profile, plan })} />
      <PlansSection profile={profile} onProfileChange={onProfileChange} checkoutReturn={checkoutReturn} />
      <MenusSection profile={profile} onProfileChange={onProfileChange} />
    </div>
  );
}
