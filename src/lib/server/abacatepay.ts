import "server-only";
import crypto from "node:crypto";
import type { BillingCycle } from "@/lib/plan";

/**
 * Cliente mínimo da API v2 da AbacatePay. Chaves e ids ficam em variáveis de
 * ambiente; nada de segredo no código. O ambiente (teste/produção) vem da chave.
 */

const BASE_URL = "https://api.abacatepay.com/v2";

// Chave PÚBLICA publicada pela AbacatePay para validar a assinatura dos webhooks
// (docs.abacatepay.com/pages/notificacoes/seguranca). Não é segredo.
const WEBHOOK_PUBLIC_KEY =
  "t9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9";

export class AbacateError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variável de ambiente ausente: ${name}`);
  return v;
}

/** Chave de teste (abc_dev_…) = ambiente de teste. */
export function isSandbox(): boolean {
  return env("ABACATEPAY_API_KEY").startsWith("abc_dev_");
}

export function appUrl(): string {
  return env("APP_URL").replace(/\/+$/, "");
}

export function productIdFor(cycle: BillingCycle): string {
  const name = { monthly: "ABACATEPAY_PRODUCT_MONTHLY", quarterly: "ABACATEPAY_PRODUCT_QUARTERLY", annual: "ABACATEPAY_PRODUCT_ANNUAL" }[cycle];
  return env(name);
}

const FREQUENCY_TO_CYCLE: Record<string, BillingCycle> = {
  MONTHLY: "monthly",
  QUARTERLY: "quarterly",
  ANNUALLY: "annual",
};

export function cycleFromFrequency(frequency: unknown): BillingCycle | null {
  return typeof frequency === "string" ? (FREQUENCY_TO_CYCLE[frequency.toUpperCase()] ?? null) : null;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { Authorization: `Bearer ${env("ABACATEPAY_API_KEY")}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as { data?: T; success?: boolean; error?: string | null } | null;
  if (!res.ok || !json || json.success === false) {
    throw new AbacateError(json?.error || `Erro ${res.status} na AbacatePay`, res.status);
  }
  return json.data as T;
}

export async function createCustomer(input: { email: string; name?: string; taxId?: string }): Promise<{ id: string }> {
  const body: Record<string, string> = { email: input.email };
  if (input.name) body.name = input.name;
  if (input.taxId) body.taxId = input.taxId;
  return call<{ id: string }>("POST", "/customers/create", body);
}

export async function createSubscriptionCheckout(input: {
  productId: string;
  customerId: string;
  externalId: string;
  completionUrl: string;
  returnUrl: string;
}): Promise<{ id: string; url: string }> {
  const make = (methods: string[]) =>
    call<{ id: string; url: string }>("POST", "/subscriptions/create", {
      items: [{ id: input.productId, quantity: 1 }],
      methods,
      customerId: input.customerId,
      externalId: input.externalId,
      completionUrl: input.completionUrl,
      returnUrl: input.returnUrl,
    });
  try {
    return await make(["CARD", "PIX"]);
  } catch (err) {
    // Pix Automático é liberado por conta; se ainda não estiver, oferece só cartão.
    if (err instanceof AbacateError && /pix/i.test(err.message)) return make(["CARD"]);
    throw err;
  }
}

export async function cancelSubscription(subscriptionId: string): Promise<void> {
  await call("POST", "/subscriptions/cancel", { id: subscriptionId });
}

// ─── Webhook ────────────────────────────────────────────────────────────────

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Prova de origem: o secret que cadastramos no webhook. */
export function verifyWebhookSecret(provided: string | null): boolean {
  const expected = process.env.ABACATEPAY_WEBHOOK_SECRET;
  if (!expected || !provided) return false;
  return safeEqual(provided, expected);
}

/** Prova de integridade: HMAC-SHA256 do corpo bruto, em base64. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", WEBHOOK_PUBLIC_KEY).update(rawBody).digest("base64");
  return safeEqual(signature, expected);
}
