// Simula webhooks da AbacatePay (assinados como os reais) contra o servidor local.
// Serve para testar renovação, cancelamento e repetição de eventos, que o Modo Teste não deixa adiantar.
//
// Uso (na raiz do projeto, com o servidor rodando):
//   node --env-file=.env.local scripts/simulate-abacate-webhook.mjs <evento> [opções]
//
// Eventos: subscription.completed | subscription.renewed | subscription.cancelled | subscription.payment_failed
// Opções:
//   --external=cmd_...   checkout do usuário (padrão: o checkout mais recente no banco)
//   --cycle=monthly|quarterly|annual   (padrão: o do checkout)
//   --reason=dispute_opened            motivo do cancelamento (cancelled)
//   --url=http://localhost:3000        servidor (padrão)
//   --twice                            envia o mesmo evento duas vezes (testa idempotência)
//   --bad-signature | --bad-secret     testa a recusa (deve responder 401)
import crypto from "node:crypto";
import fs from "node:fs";
import { neon } from "@neondatabase/serverless";

const args = process.argv.slice(2);
const event = args.find((a) => !a.startsWith("--"));
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const flag = (name) => args.includes(`--${name}`);

const EVENTS = ["subscription.completed", "subscription.renewed", "subscription.cancelled", "subscription.payment_failed"];
if (!EVENTS.includes(event)) {
  console.error("Informe o evento:", EVENTS.join(" | "));
  process.exit(1);
}

const secret = process.env.ABACATEPAY_WEBHOOK_SECRET;
if (!secret || !process.env.DATABASE_URL) {
  console.error("Faltam ABACATEPAY_WEBHOOK_SECRET e/ou DATABASE_URL (use --env-file=.env.local).");
  process.exit(1);
}

// Chave pública de assinatura: a mesma usada pelo servidor.
const src = fs.readFileSync(new URL("../src/lib/server/abacatepay.ts", import.meta.url), "utf8");
const publicKey = src.match(/WEBHOOK_PUBLIC_KEY =\s*"([^"]+)"/)?.[1];
if (!publicKey) throw new Error("Não achei a chave pública em src/lib/server/abacatepay.ts");

const sql = neon(process.env.DATABASE_URL);
let externalId = opt("external");
let cycle = opt("cycle");
const rows = externalId
  ? await sql("SELECT external_id, cycle FROM public.subscription_checkouts WHERE external_id = $1", [externalId])
  : await sql("SELECT external_id, cycle FROM public.subscription_checkouts ORDER BY created_at DESC LIMIT 1");
if (!rows[0]) {
  console.error("Nenhum checkout encontrado. Inicie uma assinatura pela tela de planos primeiro.");
  process.exit(1);
}
externalId = rows[0].external_id;
cycle = cycle ?? rows[0].cycle;

const FREQ = { monthly: "MONTHLY", quarterly: "QUARTERLY", annual: "ANNUALLY" };
const PRICE = { monthly: 2990, quarterly: 8490, annual: 32290 };
const now = new Date().toISOString();
const subId = "subs_sim_" + crypto.createHash("sha1").update(externalId).digest("hex").slice(0, 12);
const cancelled = event === "subscription.cancelled";

const body = JSON.stringify({
  id: "log_sim_" + crypto.randomUUID(),
  event,
  apiVersion: 2,
  devMode: true,
  data: {
    subscription: {
      id: subId,
      amount: PRICE[cycle],
      currency: "BRL",
      method: "CARD",
      status: cancelled ? "CANCELLED" : "ACTIVE",
      frequency: FREQ[cycle],
      createdAt: now,
      updatedAt: now,
      canceledAt: cancelled ? now : null,
      cancelPolicy: cancelled ? "NOW" : null,
      cancelledDueTo: cancelled ? (opt("reason") ?? null) : null,
    },
    customer: { id: "cust_sim", name: "Teste", email: "teste@example.com", taxId: "***.***.***-00" },
    checkout: { id: "bill_sim", externalId, frequency: "SUBSCRIPTION", amount: PRICE[cycle], status: "PAID", metadata: null },
    payment: {
      id: "pay_sim_" + crypto.randomUUID(),
      amount: PRICE[cycle],
      status: event === "subscription.payment_failed" ? "FAILED" : "APPROVED",
      createdAt: now,
      updatedAt: now,
    },
  },
});

let signature = crypto.createHmac("sha256", publicKey).update(body).digest("base64");
if (flag("bad-signature")) signature = "x" + signature.slice(1);
const sent = flag("bad-secret") ? "segredo-errado" : secret;

const url = (opt("url") ?? "http://localhost:3000") + "/api/webhooks/abacatepay";
for (let i = 0; i < (flag("twice") ? 2 : 1); i++) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Webhook-Secret": sent, "X-Webhook-Signature": signature },
    body,
  });
  console.log(`${event} (${cycle}) → ${res.status}`, await res.text());
}
