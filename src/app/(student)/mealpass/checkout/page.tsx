"use client";

import { CheckCircle2, CreditCard, Plus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { Button, Chip, McpChip, inr, toast } from "@/components/ui";
import { EmptyState, Lnk, PageHeader, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import { useCart } from "@/store/cart";
import { MODE_LABEL, SLOT_LABEL, providerLadder, purchasePasses, type PurchaseResult } from "@/domain";

export default function Checkout() {
  const { s, student } = useStudent();
  const lines = useCart((c) => c.lines);
  const remove = useCart((c) => c.remove);
  const clear = useCart((c) => c.clear);
  const run = useApp((x) => x.run);
  const [guestBudget, setGuestBudget] = useState(student.guestBudget || 0);
  const [failSecond, setFailSecond] = useState(false);
  const [done, setDone] = useState<PurchaseResult | null>(null);
  const [busy, setBusy] = useState(false);

  const priced = lines.map((l) => {
    const t = providerLadder(s, l.providerId, l.slot).find((x) => x.size === l.size)!;
    return { l, t, amount: t.size * t.unitPrice, provider: s.providers[l.providerId] };
  });
  const total = priced.reduce((a, x) => a + x.amount, 0);
  const feeEstimate = priced.reduce((a, { l, t }) => {
    const perMeal = l.defaultMode === "swiggy_delivery" ? s.config.deliveryFee : l.defaultMode === "provider_delivery" ? s.providers[l.providerId].providerDeliveryFee : 0;
    return a + perMeal * Math.round(t.size * 0.9);
  }, 0);
  const lunchOnly = lines.length === 1 && lines[0].slot === "lunch";

  const pay = () => {
    setBusy(true);
    const r = run((st) => purchasePasses(st, { studentId: student.id, lines, simulateFailLines: failSecond && lines.length > 1 ? [1] : undefined, key: `buy:${student.id}:${crypto.randomUUID()}` }), { label: "Bought passes" });
    setBusy(false);
    if (r.ok) {
      setDone(r.data);
      clear();
      toast("Payment received. Your pass is active.", "good");
    } else toast(r.error.message, "bad");
  };

  if (done) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center" data-testid="purchase-success">
        <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 12 }}>
          <CheckCircle2 size={72} className="text-good" />
        </motion.div>
        <h1 className="mt-3 text-2xl font-extrabold">You are all set</h1>
        <p className="mt-1 text-sm text-ink-2">
          {done.passIds.length} pass{done.passIds.length === 1 ? "" : "es"} active for {inr(done.total)}. One payment, separate settlements per mess.
          {done.refunded > 0 && ` One line failed and ${inr(done.refunded)} was refunded automatically.`}
        </p>
        <Lnk href="/mealpass/calendar" className="mt-5 w-full">
          <Button className="w-full" size="lg">Plan my week</Button>
        </Lnk>
        <Lnk href="/mealpass" className="mt-2 text-sm font-bold text-swiggy">Go to my MealPass</Lnk>
      </div>
    );
  }

  return (
    <div className="pb-40">
      <PageHeader title="Checkout" sub="One payment for all your meal slots" />
      {lines.length === 0 ? (
        <div className="pt-6">
          <EmptyState title="Your checkout is empty" body="Pick a mess and a plan, then add lunch, dinner or breakfast passes together." action={<Lnk href="/mealpass/discover"><Button>Find a mess</Button></Lnk>} />
        </div>
      ) : (
        <div className="space-y-4 px-4 pt-4">
          <div className="space-y-3">
            {priced.map(({ l, t, amount, provider }) => (
              <div key={l.id} className="rounded-2xl bg-white p-3.5 shadow-card" data-testid={`line-${l.slot}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase text-ink-3">{SLOT_LABEL[l.slot]} pass</div>
                    <div className="text-base font-extrabold">{provider.name}</div>
                    <div className="mt-0.5 text-xs text-ink-2">{t.size} meals · {inr(t.unitPrice)} each · valid {t.validityDays} days</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Chip>{MODE_LABEL[l.defaultMode]}</Chip>
                      <Chip>{l.weeklyPattern.length} days/week</Chip>
                      {l.recurringAddonIds?.length ? <Chip tone="good">Health+ ×{l.recurringAddonIds.length}</Chip> : null}
                      {l.source === "provider_brought" && <Chip tone="info">Mess invite</Chip>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular text-lg font-extrabold">{inr(amount)}</div>
                    <button aria-label={`Remove ${l.slot} pass`} onClick={() => remove(l.id)} className="mt-1 text-ink-3 hover:text-bad">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {lunchOnly && (
              <Lnk href="/mealpass/discover" className="flex-1">
                <Button variant="secondary" size="sm" className="w-full"><Plus size={14} /> Add dinner (any mess)</Button>
              </Lnk>
            )}
            <Lnk href="/mealpass/discover" className="flex-1">
              <Button variant="secondary" size="sm" className="w-full"><Plus size={14} /> Add another meal</Button>
            </Lnk>
          </div>

          <section className="rounded-2xl bg-white p-3.5 shadow-card">
            <h3 className="text-sm font-extrabold">Payment summary</h3>
            <div className="mt-2 space-y-1.5 text-sm">
              {priced.map(({ l, amount, provider }) => (
                <div key={l.id} className="flex justify-between text-ink-2">
                  <span>{SLOT_LABEL[l.slot]} · {provider.name}</span>
                  <span className="tabular font-semibold text-ink">{inr(amount)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-2 text-base font-extrabold">
                <span>Pay now</span>
                <span className="tabular" data-testid="checkout-total">{inr(total)}</span>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-3">
              Each mess is paid separately for the meals you actually eat, two days later. Your prepayment is held as a liability for your credits, not Swiggy income. Taxes: unverified [U], shown ex-tax in this prototype.
            </p>
          </section>

          {feeEstimate > 0 && (
            <section className="rounded-2xl bg-swiggy-50 p-3.5 text-xs leading-relaxed text-swiggy-700">
              <b>Delivery fees (not charged now):</b> about {inr(feeEstimate)} over the life of your pass, only for meals that are delivered. Rates are fixed at purchase. If others skip, your fee does not change. If a delivery is missed, the fee is refunded.
            </section>
          )}

          <section className="rounded-2xl bg-white p-3.5 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Guest meal budget</h3>
              <span className="tabular text-sm font-extrabold">{guestBudget === 0 ? "Off" : inr(guestBudget)}</span>
            </div>
            <input type="range" min={0} max={1000} step={100} value={guestBudget} onChange={(e) => setGuestBudget(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-swiggy)]" aria-label="Guest meal budget per month" />
            <p className="text-[11px] text-ink-3">A monthly cap for eating at another kitchen when you skip. Nothing is charged now or held. Guest meals cost the other kitchen&rsquo;s own price.</p>
          </section>

          <section className="rounded-2xl bg-white p-3.5 shadow-card">
            <div className="flex items-center gap-2 text-sm font-extrabold"><CreditCard size={16} /> Pay with UPI <McpChip kind="sim" className="ml-auto" /></div>
            <p className="mt-1 text-[11px] text-ink-3">Simulated payment for the demo. No real money moves. Escrow and refund routing would use Swiggy&rsquo;s licensed payment infrastructure [U].</p>
            {lines.length > 1 && (
              <label className="mt-2 flex items-center gap-2 text-[11px] text-ink-3">
                <input type="checkbox" checked={failSecond} onChange={(e) => setFailSecond(e.target.checked)} className="accent-[var(--color-swiggy)]" /> Demo: make the second pass fail to see the automatic line refund
              </label>
            )}
          </section>
        </div>
      )}
      {lines.length > 0 && (
        <div className="absolute inset-x-0 bottom-[68px] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
          <Button className="w-full" size="lg" disabled={busy} onClick={pay} data-testid="pay-button">
            Pay {inr(total)}
          </Button>
        </div>
      )}
    </div>
  );
}
