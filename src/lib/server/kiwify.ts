import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { BillingCycle } from "@/lib/plan";

/**
 * Kiwify: o pagamento acontece no checkout hospedado deles (link por plano) e o sistema só
 * recebe webhooks. Não há API para criar checkout nem para cancelar assinatura.
 */

const CHECKOUT_ENV: Record<BillingCycle, string> = {
  monthly: "KIWIFY_CHECKOUT_MONTHLY",
  quarterly: "KIWIFY_CHECKOUT_QUARTERLY",
  annual: "KIWIFY_CHECKOUT_ANNUAL",
};

/** Link de checkout do plano, ou null se não estiver configurado. Só aceita endereços da Kiwify. */
export function checkoutUrlFor(cycle: BillingCycle): string | null {
  const url = process.env[CHECKOUT_ENV[cycle]]?.trim();
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === "pay.kiwify.com.br" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Ciclo do plano na Kiwify (plan.frequency). Ciclos que não vendemos devolvem null. */
export function cycleFromFrequency(frequency: unknown): BillingCycle | null {
  switch (frequency) {
    case "monthly":
      return "monthly";
    case "quarterly":
      return "quarterly";
    case "annually":
    case "annual":
    case "yearly":
      return "annual";
    default:
      return null;
  }
}

/**
 * A Kiwify envia `?signature=<hex>`: HMAC-SHA1 do corpo cru, com o token do webhook como chave.
 * O token é gerado pela Kiwify (não dá para escolher). Sem token configurado, recusa tudo (chave vazia não prova nada).
 */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const token = process.env.KIWIFY_WEBHOOK_TOKEN;
  if (!token || token.length < 8 || !signature) return false;
  const expected = createHmac("sha1", token).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}
