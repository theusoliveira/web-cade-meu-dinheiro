"use client";

import { Lock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";

/** Mostrado no lugar de uma página do plano pago quando o usuário está no plano grátis. */
export function PaidFeatureNotice({ title, onSeePlan }: { title: string; onSeePlan: () => void }) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader eyebrow="Plano pago" title={title} />
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center sm:p-10">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-light)] text-[var(--accent)]">
          <Lock className="h-5 w-5" aria-hidden />
        </div>
        <h2 className="text-base font-semibold text-[var(--foreground)]">Disponível no plano pago</h2>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--muted)]">
          Seus dados desta página continuam guardados. Ao assinar, tudo volta a ficar disponível.
        </p>
        <Button className="mt-5" onClick={onSeePlan}>Ver minha assinatura</Button>
      </section>
    </div>
  );
}
