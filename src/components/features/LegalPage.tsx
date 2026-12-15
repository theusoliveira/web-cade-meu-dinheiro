import Link from "next/link";

/** Moldura simples das páginas públicas de termos e privacidade (abrem sem login). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-[100dvh] bg-[var(--background)] px-4 py-10 sm:px-8">
      <article className="mx-auto w-full max-w-2xl">
        <Link href="/" className="text-sm font-medium text-[var(--accent)] hover:underline">← Voltar</Link>
        <h1 className="mt-4 text-2xl font-bold text-[var(--foreground)]">{title}</h1>
        <p className="mt-1 text-xs text-[var(--muted)]">Última atualização: {updated}</p>
        <div className="mt-6 grid gap-6 text-sm leading-relaxed text-[var(--foreground)]">{children}</div>
      </article>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function LegalList({ items }: { items: string[] }) {
  return (
    <ul className="grid list-disc gap-1 pl-5 text-[var(--foreground)]">
      {items.map((i) => <li key={i}>{i}</li>)}
    </ul>
  );
}

/** E-mail de contato exibido nas páginas; definido em SUPPORT_EMAIL na Vercel. */
export function SupportContact() {
  const email = process.env.SUPPORT_EMAIL?.trim();
  return email
    ? <p>Fale com a gente pelo e-mail <a className="underline" href={`mailto:${email}`}>{email}</a>.</p>
    : <p>Fale com a gente pelo canal de suporte indicado na página de pagamento.</p>;
}
