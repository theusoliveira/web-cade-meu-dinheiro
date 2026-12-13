// Simula webhooks da Kiwify (assinados como os reais) contra o servidor local.
// A Kiwify não tem ambiente de teste, então é assim que se testa renovação, cancelamento e repetição.
//
// Uso (na raiz do projeto, com o servidor rodando):
//   node --env-file=.env.local scripts/simulate-kiwify-webhook.mjs <evento> --email=voce@exemplo.com [opções]
//
// Eventos (nomes que vão dentro do aviso): order_approved | subscription_renewed | subscription_late
//          | subscription_canceled | order_refunded | chargeback
// Opções:
//   --email=...                       e-mail do cliente (use o da conta que está testando)
//   --cycle=monthly|quarterly|annual  (padrão: monthly)
//   --sub=...                         id da assinatura (padrão: sim_sub_<e-mail>, o mesmo entre as chamadas)
//   --order=...                       id do pedido (padrão: novo a cada chamada; use o mesmo para testar repetição)
//   --months=N                        meses a partir de hoje até o fim do acesso (padrão: os do ciclo)
//   --no-access                       cancelamento sem acesso restante (customer_access.has_access = false)
//   --url=http://localhost:3000       servidor (padrão)
//   --twice                           envia o mesmo aviso duas vezes (testa idempotência)
//   --bad-signature                   assinatura errada (deve responder 401)
import crypto from "node:crypto";

const args = process.argv.slice(2);
const event = args.find((a) => !a.startsWith("--"));
const opt = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const flag = (name) => args.includes(`--${name}`);

const EVENTS = ["order_approved", "subscription_renewed", "subscription_late", "subscription_canceled", "order_refunded", "chargeback"];
if (!EVENTS.includes(event)) {
  console.error("Informe o evento:", EVENTS.join(" | "));
  process.exit(1);
}
const email = opt("email");
if (!email) {
  console.error("Informe --email=<e-mail da conta que está testando>");
  process.exit(1);
}
const token = process.env.KIWIFY_WEBHOOK_TOKEN;
if (!token) {
  console.error("Falta KIWIFY_WEBHOOK_TOKEN (use --env-file=.env.local).");
  process.exit(1);
}

const cycle = opt("cycle") ?? "monthly";
const FREQ = { monthly: ["monthly", 1], quarterly: ["quarterly", 3], annual: ["annually", 12] };
if (!FREQ[cycle]) {
  console.error("--cycle deve ser monthly, quarterly ou annual");
  process.exit(1);
}
const months = Number(opt("months") ?? FREQ[cycle][1]);
const end = new Date();
end.setUTCMonth(end.getUTCMonth() + months);

const orderId = opt("order") ?? crypto.randomUUID();
const subId = opt("sub") ?? `sim_sub_${email}`;
const canceled = event === "subscription_canceled" || event === "order_refunded" || event === "chargeback";

const body = JSON.stringify({
  order_id: orderId,
  order_status: event === "order_refunded" ? "refunded" : event === "chargeback" ? "chargedback" : event === "subscription_late" ? "refused" : "paid",
  webhook_event_type: event,
  payment_method: "credit_card",
  approved_date: new Date().toISOString().slice(0, 16).replace("T", " "),
  subscription_id: subId,
  Customer: { email, full_name: "Cliente Simulado" },
  Subscription: {
    id: subId,
    status: canceled ? "canceled" : event === "subscription_late" ? "waiting_payment" : "active",
    start_date: new Date().toISOString(),
    next_payment: end.toISOString(),
    customer_access: { has_access: flag("no-access") ? false : true, active_period: true, access_until: end.toISOString() },
    plan: { id: "sim_plan", name: cycle, frequency: FREQ[cycle][0], qty_charges: 0 },
  },
});

const signature = flag("bad-signature")
  ? "0".repeat(40)
  : crypto.createHmac("sha1", token).update(body).digest("hex");
const base = opt("url") ?? "http://localhost:3000";
const target = `${base}/api/webhooks/kiwify?signature=${signature}`;

for (let i = 0; i < (flag("twice") ? 2 : 1); i++) {
  const res = await fetch(target, { method: "POST", headers: { "content-type": "application/json" }, body });
  console.log(`${event} (${cycle}) → ${res.status} ${await res.text()}`);
}
