"use client";

import { AlertCircle, CalendarOff, Gift, Leaf, ReceiptText, Sparkles, Truck } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { Button, Card, Chip, FoodImage, SectionTitle, inr } from "@/components/ui";
import { EmptyState, Lnk, PageHeader, useStudent } from "@/components/student/common";
import { EditSheet, MealCard, SkipSheet, useMealSheets } from "@/components/student/meal";
import {
  MODE_LABEL,
  SLOT_LABEL,
  addDays,
  batchBoard,
  offerCommitted,
  offerThreshold,
  passCredits,
  prettyDayMonth,
  studentMealsOnDate,
  studentPasses,
  today,
  CLASS_LABEL,
  type Pass,
} from "@/domain";

function CreditBar({ a, p, l, r }: { a: number; p: number; l: number; r: number }) {
  const total = Math.max(1, a + p + l + r);
  const seg = (n: number, c: string, label: string) => <div title={`${label}: ${n}`} className={c} style={{ width: `${(n / total) * 100}%` }} />;
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-line" role="img" aria-label={`${a} available, ${p} planned, ${l} confirmed, ${r} eaten`}>
      {seg(r, "bg-ink", "Eaten")}
      {seg(l, "bg-swiggy", "Confirmed")}
      {seg(p, "bg-swiggy-300", "Planned")}
      {seg(a, "bg-emerald-400", "Available")}
    </div>
  );
}

function PassCard({ pass }: { pass: Pass }) {
  const { s } = useStudent();
  const c = passCredits(s, pass);
  const provider = s.providers[pass.providerId];
  const offer = pass.offerId ? s.offers[pass.offerId] : undefined;
  return (
    <motion.div layout className="min-w-[310px] max-w-[340px] flex-1 overflow-hidden rounded-3xl bg-white shadow-card" data-testid={`pass-${pass.slot}`}>
      <div className="relative h-24">
        <FoodImage src={provider.image} alt={provider.name} className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
        <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between text-white">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wide text-white/80">{SLOT_LABEL[pass.slot]} pass</div>
            <div className="text-lg font-extrabold leading-tight">{provider.name}</div>
          </div>
          <Chip tone="dark" className="!bg-white/90 !text-ink">{MODE_LABEL[pass.defaultMode]}</Chip>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="tabular text-4xl font-extrabold leading-none text-ink" data-testid={`available-${pass.slot}`}>{c.available}</div>
            <div className="mt-1 text-xs font-semibold text-ink-3">meals available to plan</div>
          </div>
          <div className="text-right text-xs text-ink-3">
            <div className="font-bold text-ink-2">{c.daysLeft} days left</div>
            <div>valid till {prettyDayMonth(pass.endDate)}</div>
          </div>
        </div>
        <div className="mt-3">
          <CreditBar a={c.available} p={c.planned} l={c.locked} r={c.redeemed} />
          <div className="tabular mt-2 grid grid-cols-4 gap-1 text-center text-[11px] font-semibold">
            <div className="rounded-lg bg-emerald-50 py-1 text-emerald-800" data-testid={`credit-available-${pass.slot}`}>{c.available}<div className="text-[9.5px] font-medium">Available</div></div>
            <div className="rounded-lg bg-swiggy-50 py-1 text-swiggy-700" data-testid={`credit-planned-${pass.slot}`}>{c.planned}<div className="text-[9.5px] font-medium">Planned</div></div>
            <div className="rounded-lg bg-orange-50 py-1 text-orange-800">{c.locked}<div className="text-[9.5px] font-medium">Confirmed</div></div>
            <div className="rounded-lg bg-slate-100 py-1 text-slate-700">{c.redeemed}<div className="text-[9.5px] font-medium">Eaten</div></div>
          </div>
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-3">
          Skip before each cutoff and the credit stays. You have about {Math.max(0, c.skipRoomDays)} spare days in this pass. Unused meals at the end are refunded by the usage-based rule.
        </p>
        {offer && pass.defaultMode === "swiggy_delivery" && (
          <div className="mt-2 flex items-center gap-2 rounded-xl bg-swiggy-50 p-2 text-xs font-semibold text-swiggy-700">
            <Truck size={14} /> Community delivery is {offer.status} · {offerCommitted(s, offer.id)}/{offerThreshold(s, offer.id)} at your drop point. Fee {inr(pass.deliveryFeeLocked)} per delivered meal, price-locked.
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <Lnk href="/mealpass/calendar" className="flex-1">
            <Button className="w-full" size="sm">
              Plan my week
            </Button>
          </Lnk>
          <Lnk href="/mealpass/credits" className="flex-1">
            <Button className="w-full" size="sm" variant="secondary">
              Credits and refund
            </Button>
          </Lnk>
        </div>
      </div>
    </motion.div>
  );
}

export default function MealPassHome() {
  const { s, student } = useStudent();
  const passes = studentPasses(s, student.id);
  const { skipId, setSkipId, editId, setEditId } = useMealSheets();
  const tmr = addDays(today(s), 1);
  const todays = studentMealsOnDate(s, student.id, today(s));
  const tomorrows = studentMealsOnDate(s, student.id, tmr);
  const batches = batchBoard(s, tmr).filter((b) => passes.some((p) => p.providerId === b.providerId && p.slot === b.slot));
  const coupons = s.coupons.filter((c) => c.studentId === student.id && c.status === "issued");

  return (
    <div>
      <PageHeader title="My MealPass" sub={`${student.name} · ${student.dietType.replace("_", " ")}${student.allergens.length ? ` · allergic: ${student.allergens.join(", ")}` : ""}`} back={false} />
      {passes.length === 0 ? (
        <div className="pt-6">
          <EmptyState
            title="No MealPass yet"
            body="Pick a mess near you, choose a plan and meals-per-week, and skip any meal before its cutoff without losing it."
            action={
              <Lnk href="/mealpass/discover">
                <Button>Find a mess</Button>
              </Lnk>
            }
          />
        </div>
      ) : (
        <>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pt-4">
            {passes.map((p) => (
              <PassCard key={p.id} pass={p} />
            ))}
          </div>

          {coupons.length > 0 && (
            <Lnk href="/mealpass/backup" className="mx-4 mt-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <AlertCircle size={20} className="text-amber-700" />
              <div className="flex-1 text-sm">
                <div className="font-extrabold text-amber-900">A meal was cancelled. Your credit is restored.</div>
                <div className="text-xs text-amber-800">Use your {inr(coupons[0].value)} backup coupon to order from Swiggy Food now.</div>
              </div>
            </Lnk>
          )}

          <div className="mt-5">
            <SectionTitle>Today</SectionTitle>
            <div className="space-y-3 px-4">
              {todays.length === 0 && <p className="text-sm text-ink-3">No meals today.</p>}
              {todays.map((v) => (
                <MealCard key={v.meal.id} view={v} compact onSkip={() => setSkipId(v.meal.id)} onEdit={() => setEditId(v.meal.id)} />
              ))}
            </div>
          </div>

          <div className="mt-5">
            <SectionTitle
              right={
                <Lnk href="/mealpass/calendar" className="text-xs font-bold text-swiggy">
                  Whole week
                </Lnk>
              }
            >
              Tomorrow
            </SectionTitle>
            <div className="space-y-3 px-4" data-testid="tomorrow-meals">
              {tomorrows.length === 0 && <p className="text-sm text-ink-3">Nothing planned for tomorrow.</p>}
              {tomorrows.map((v) => (
                <MealCard key={v.meal.id} view={v} onSkip={() => setSkipId(v.meal.id)} onEdit={() => setEditId(v.meal.id)} />
              ))}
            </div>
          </div>

          {batches.length > 0 && (
            <div className="mt-5">
              <SectionTitle>Your community delivery</SectionTitle>
              <div className="space-y-2 px-4">
                {batches.map((b) => (
                  <Card key={b.key} className="p-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-extrabold">{SLOT_LABEL[b.slot]} · {b.providerName}</div>
                      <Chip tone={b.econ.cls === "fee_only" ? "good" : b.econ.cls === "contribution_supported" ? "info" : "warn"}>{CLASS_LABEL[b.econ.cls]}</Chip>
                    </div>
                    <div className="mt-1 text-xs text-ink-3">
                      {b.projected} meals expected tomorrow at {b.dropPoints.map((d) => d.name).join(", ")}. Your delivery fee does not change when others skip.
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5">
            <SectionTitle>More with MealPass</SectionTitle>
            <div className="grid grid-cols-2 gap-3 px-4">
              {[
                { href: "/mealpass/guest", t: "Guest meal", d: "Eat at another kitchen, keep your credit", i: Gift },
                { href: "/mealpass/healthplus", t: "Health+", d: "Fruit, curd, sprouts with your meal", i: Leaf },
                { href: "/mealpass/hold", t: "Holiday hold", d: "Going home? Pause and extend", i: CalendarOff },
                { href: "/mealpass/credits", t: "Credits and refunds", d: "Pay for what you eat", i: ReceiptText },
              ].map(({ href, t, d, i: Icon }) => (
                <Lnk key={href} href={href} className="rounded-2xl bg-white p-3 shadow-card">
                  <Icon size={20} className="text-swiggy" />
                  <div className="mt-1.5 text-sm font-extrabold">{t}</div>
                  <div className="text-xs text-ink-3">{d}</div>
                </Lnk>
              ))}
            </div>
            <Lnk href="/mealpass/discover" className="mx-4 mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-swiggy-300 bg-swiggy-50 p-3 text-sm font-bold text-swiggy-700">
              <Sparkles size={16} /> Add a breakfast, lunch or dinner pass
            </Lnk>
          </div>
        </>
      )}
      <SkipSheet mealId={skipId} onClose={() => setSkipId(null)} />
      <EditSheet mealId={editId} onClose={() => setEditId(null)} />
    </div>
  );
}
