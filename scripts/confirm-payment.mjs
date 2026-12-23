import { createHmac } from "node:crypto";

const secret = process.env.SOCIALFLOW_WEBHOOK_SECRET;
const base = process.env.SOCIALFLOW_URL ?? "https://social-flow-alpha.vercel.app";
const [userId, plan, amount, currency = "PKR", interval = "month"] = process.argv.slice(2);

if (!secret || !userId || !plan || !amount) {
  console.error(
    "Usage: SOCIALFLOW_WEBHOOK_SECRET=... node scripts/confirm-payment.mjs <userId> <plan> <amount> [currency] [interval]",
  );
  process.exit(1);
}

const body = JSON.stringify({
  id: `evt_${Date.now()}`,
  type: "payment.succeeded",
  userId,
  plan,
  amount: Number(amount),
  currency,
  interval,
});
const sig = createHmac("sha256", secret).update(body).digest("hex");
const res = await fetch(`${base}/api/billing/webhook`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-socialflow-signature": sig,
  },
  body,
});
console.log(res.status, await res.text());
