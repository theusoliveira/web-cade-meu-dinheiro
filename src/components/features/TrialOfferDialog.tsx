"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { startFreeTrial } from "@/actions/subscription";
import { TRIAL_DAYS, type PlanInfo } from "@/lib/plan";

type Props = {
  onStarted: (plan: PlanInfo) => void;
  onClose: () => void;
};

/** Oferta do teste grátis: os dias só contam quando o usuário aceita. */
export function TrialOfferDialog({ onStarted, onClose }: Props) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function accept() {
    setLoading(true);
    setError(null);
    try {
      const res = await startFreeTrial();
      if (res.ok) onStarted(res.plan);
      else setError(res.error);
    } catch (err) {
      console.error(err);
      setError("Não foi possível iniciar o teste. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-title"
        className="w-full max-w-md rounded-2xl bg-[var(--surface)] p-6 shadow-xl"
      >
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-light)] text-[var(--accent)]">
          <Sparkles className="h-5 w-5" aria-hidden />
        </div>
        <h2 id="trial-title" className="text-lg font-semibold text-[var(--foreground)]">
          Teste todos os recursos por {TRIAL_DAYS} dias
        </h2>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          Libere Lançamentos PJ, Distribuição de salário, Controle de Gastos e Rebalanceador, sem informar cartão ou
          qualquer dado de pagamento. Os {TRIAL_DAYS} dias só começam a contar quando você aceitar. Ao terminar, você
          volta ao plano grátis e não perde nenhum dado.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-[var(--expense)]">{error}</p>}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={loading}>
            Agora não
          </Button>
          <Button className="flex-1" onClick={accept} disabled={loading}>
            {loading ? "Iniciando…" : `Começar meus ${TRIAL_DAYS} dias grátis`}
          </Button>
        </div>
      </div>
    </div>
  );
}
