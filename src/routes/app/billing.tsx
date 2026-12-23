import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Btn, Card, PageHeader } from "@/components/ui";
import {
  PLANS,
  formatMoney,
  priceFor,
  type Currency,
  type Interval,
  type PlanId,
} from "@/lib/socialflow/domain";
import { actions, errText, useAction, useBoard, useBoot } from "@/lib/socialflow/hooks";

export const Route = createFileRoute("/app/billing")({ component: BillingPage });

/** Edit these to your real payment details before you publish. */
const PAY_INSTRUCTIONS = {
  jazzCash: "03XX-XXXXXXX",
  bankName: "Your bank",
  accountTitle: "Your name / studio",
  accountNumber: "XXXX-XXXXXXX",
  note: "Send the exact amount. Put your account email in the transfer note.",
};

type PendingPay = {
  paymentId: string;
  userId: string;
  plan: PlanId;
  amount: number;
  currency: Currency;
  interval: Interval;
};

function BillingPage() {
  const boot = useBoot();
  const board = useBoard();
  const request = useAction(actions.requestPlan);
  const [currency, setCurrency] = useState<Currency>("PKR");
  const [interval, setInterval] = useState<Interval>("month");
  const [pending, setPending] = useState<PendingPay | null>(null);
  const plan = boot.data?.plan ?? "free";
  const userId = boot.data?.user?.id ?? "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing"
        lede="Request a plan, pay outside the app, then we unlock it with a signed webhook."
      />

      <div className="flex flex-wrap gap-2">
        {(["PKR", "USD"] as Currency[]).map((code) => (
          <button
            key={code}
            type="button"
            className={`sf-btn ${currency === code ? "sf-btn-navy" : "sf-btn-quiet"}`}
            onClick={() => setCurrency(code)}
          >
            {code}
          </button>
        ))}
        {(["month", "year"] as Interval[]).map((code) => (
          <button
            key={code}
            type="button"
            className={`sf-btn ${interval === code ? "sf-btn-navy" : "sf-btn-quiet"}`}
            onClick={() => setInterval(code)}
          >
            {code === "year" ? "Yearly (10×)" : "Monthly"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(Object.keys(PLANS) as PlanId[]).map((id) => {
          const spec = PLANS[id];
          const amount = priceFor(id, currency, interval);
          const current = plan === id;
          return (
            <Card key={id}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{spec.name}</h2>
                {current ? <Badge value="active" /> : null}
              </div>
              <p className="mt-2 text-2xl font-semibold">{formatMoney(amount, currency)}</p>
              <p className="mt-1 text-sm text-muted">{spec.blurb}</p>
              <Btn
                className="mt-4"
                tone={current || id === "free" ? "quiet" : "primary"}
                disabled={request.isPending || (current && id !== "free")}
                onClick={() =>
                  request.mutate(
                    { plan: id, currency, interval },
                    {
                      onSuccess: (result) => {
                        const r = result as {
                          message: string;
                          status?: string;
                          paymentId?: string;
                          userId?: string;
                          plan?: PlanId;
                          amount?: number;
                          currency?: Currency;
                          interval?: Interval;
                        };
                        toast.success(r.message);
                        if (
                          r.status === "awaiting_provider" &&
                          r.paymentId &&
                          r.userId &&
                          r.plan &&
                          typeof r.amount === "number" &&
                          r.currency &&
                          r.interval
                        ) {
                          setPending({
                            paymentId: r.paymentId,
                            userId: r.userId,
                            plan: r.plan,
                            amount: r.amount,
                            currency: r.currency,
                            interval: r.interval,
                          });
                        } else {
                          setPending(null);
                        }
                      },
                      onError: (error) => toast.error(errText(error)),
                    },
                  )
                }
              >
                {id === "free" ? "Move to Free" : current ? "Current plan" : "Request upgrade"}
              </Btn>
            </Card>
          );
        })}
      </div>

      {pending ? (
        <Card>
          <h2 className="text-lg font-semibold">Pay to unlock {PLANS[pending.plan].name}</h2>
          <p className="mt-2 text-sm text-muted">
            Send exactly{" "}
            <strong>{formatMoney(pending.amount, pending.currency)}</strong> ({pending.interval}).
            Your plan stays pending until payment is confirmed.
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            <li>JazzCash: {PAY_INSTRUCTIONS.jazzCash}</li>
            <li>
              Bank: {PAY_INSTRUCTIONS.bankName} · {PAY_INSTRUCTIONS.accountTitle} ·{" "}
              {PAY_INSTRUCTIONS.accountNumber}
            </li>
            <li>{PAY_INSTRUCTIONS.note}</li>
            <li>
              Your user id (for confirm): <code className="text-xs">{pending.userId || userId}</code>
            </li>
            <li>
              Payment id: <code className="text-xs">{pending.paymentId}</code>
            </li>
          </ul>
        </Card>
      ) : null}

      <Card>
        <h2 className="text-lg font-semibold">Payment records</h2>
        {(board.data?.payments.length ?? 0) === 0 ? (
          <p className="mt-2 text-sm text-muted">No payments yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {board.data?.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  {payment.plan} ·{" "}
                  {formatMoney(payment.amount, payment.currency === "USD" ? "USD" : "PKR")} ·{" "}
                  {payment.detail}
                </span>
                <Badge value={payment.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
