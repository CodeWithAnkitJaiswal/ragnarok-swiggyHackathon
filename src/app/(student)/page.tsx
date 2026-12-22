"use client";

import { Bell, CalendarClock, ChevronDown, Search, ShoppingBasket, Soup, Sparkles, UtensilsCrossed, Wine } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { useApp } from "@/store/app";
import { Chip, FoodImage, SectionTitle, inr } from "@/components/ui";
import { Lnk, useStudent } from "@/components/student/common";
import { MealCard, SkipSheet, EditSheet, useMealSheets } from "@/components/student/meal";
import { addDays, mealView, studentMealsOnDate, studentPasses, today, passCredits, offerCommitted, offerThreshold, MODE_LABEL } from "@/domain";

export default function HomePage() {
  const { s, student } = useStudent();
  const { skipId, setSkipId, editId, setEditId } = useMealSheets();
  const [pickProfile, setPickProfile] = useState(false);
  const cluster = s.clusters[student.clusterId];
  const dp = cluster.dropPoints.find((d) => d.id === student.dropPointId);
  const passes = studentPasses(s, student.id);
  const tmr = addDays(today(s), 1);
  const upcoming = studentMealsOnDate(s, student.id, tmr);
  const todayMeals = studentMealsOnDate(s, student.id, today(s)).filter((m) => ["preparing", "dispatched", "delivered", "locked"].includes(m.meal.status));
  void mealView;
  const providers = Object.values(s.providers);

  return (
    <div>
      {/* Swiggy-style header */}
      <div className="bg-white px-4 pb-3 pt-3">
        <div className="flex items-center justify-between">
          <button onClick={() => setPickProfile(true)} className="min-w-0 text-left" aria-label="Change delivery location or profile">
            <div className="flex items-center gap-1 text-[15px] font-extrabold text-ink">
              <span className="text-swiggy">●</span> {dp?.name ?? "Home"} <ChevronDown size={16} />
            </div>
            <div className="truncate text-xs text-ink-3">{cluster.name}, Kanpur · {student.name}</div>
          </button>
          <div className="flex items-center gap-3 text-ink-2">
            <Bell size={20} />
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-swiggy-100 text-sm font-extrabold text-swiggy-700">{student.name[0]}</div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-wash px-3 py-2.5 text-sm text-ink-3">
          <Search size={16} /> Search for &ldquo;thali&rdquo;, &ldquo;tiffin&rdquo; or a mess
        </div>
      </div>

      {/* Service tiles */}
      <div className="grid grid-cols-4 gap-2 bg-white px-4 pb-4">
        {[
          { l: "Food", i: UtensilsCrossed, href: "" },
          { l: "Instamart", i: ShoppingBasket, href: "" },
          { l: "Dineout", i: Wine, href: "" },
          { l: "MealPass", i: Soup, href: "/mealpass", isNew: true },
        ].map(({ l, i: Icon, href, isNew }) => {
          const inner = (
            <div className={`relative flex flex-col items-center gap-1.5 rounded-2xl p-2.5 ${isNew ? "bg-swiggy text-white shadow-card" : "bg-wash text-ink-2"}`}>
              {isNew && <span className="absolute -top-1.5 right-1 rounded-full bg-ink px-1.5 text-[9px] font-extrabold text-white">NEW</span>}
              <Icon size={24} />
              <span className="text-[11px] font-bold">{l}</span>
            </div>
          );
          return href ? (
            <Lnk key={l} href={href} data-testid="mealpass-tile">
              {inner}
            </Lnk>
          ) : (
            <div key={l} aria-disabled className="opacity-70">
              {inner}
            </div>
          );
        })}
      </div>

      {/* Hero */}
      <div className="px-4 pt-4">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-swiggy to-swiggy-600 p-5 text-white shadow-lift">
          <div className="absolute -right-6 -top-6 h-32 w-32 rounded-full bg-white/10" />
          <div className="absolute -bottom-10 right-8 h-24 w-24 rounded-full bg-white/10" />
          <Chip tone="dark" className="mb-2 !bg-white/20 !text-white">
            <Sparkles size={11} /> Swiggy MealPass
          </Chip>
          <h2 className="max-w-[260px] text-[22px] font-extrabold leading-tight">Your daily mess, with the flexibility of Swiggy.</h2>
          <p className="mt-1.5 max-w-[270px] text-[13px] text-white/90">Skip a meal before the cutoff and keep the credit. Dine in, pick up or get it delivered, meal by meal.</p>
          <Lnk href={passes.length ? "/mealpass" : "/mealpass/discover"} className="mt-4 inline-flex h-10 items-center rounded-xl bg-white px-4 text-sm font-extrabold text-swiggy" data-testid="hero-cta">
            {passes.length ? "Open my MealPass" : "Find a mess near me"}
          </Lnk>
        </motion.div>
      </div>

      {/* Live now */}
      {todayMeals.length > 0 && (
        <div className="mt-5">
          <SectionTitle>Happening today</SectionTitle>
          <div className="space-y-2 px-4">
            {todayMeals.map((v) => (
              <Lnk key={v.meal.id} href="/mealpass/track" className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
                <FoodImage src={v.variant.image} alt={v.variant.name} className="h-12 w-12 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-extrabold">{v.variant.name} · {v.provider.name}</div>
                  <div className="text-xs text-ink-3">{v.statusLabel} · {MODE_LABEL[v.meal.mode]}</div>
                </div>
                <Chip tone="brand">Track</Chip>
              </Lnk>
            ))}
          </div>
        </div>
      )}

      {/* Tomorrow */}
      {upcoming.length > 0 && (
        <div className="mt-5">
          <SectionTitle
            right={
              <Lnk href="/mealpass/calendar" className="text-xs font-bold text-swiggy">
                See my week
              </Lnk>
            }
          >
            Tomorrow on your MealPass
          </SectionTitle>
          <div className="space-y-3 px-4">
            {upcoming.map((v) => (
              <MealCard key={v.meal.id} view={v} onSkip={() => setSkipId(v.meal.id)} onEdit={() => setEditId(v.meal.id)} compact />
            ))}
          </div>
        </div>
      )}

      {/* Credits snapshot */}
      {passes.length > 0 && (
        <div className="mt-5 px-4">
          <div className="flex gap-3 overflow-x-auto no-scrollbar">
            {passes.map((p) => {
              const c = passCredits(s, p);
              return (
                <Lnk key={p.id} href="/mealpass" className="min-w-[200px] flex-1 rounded-2xl bg-white p-3 shadow-card">
                  <div className="text-[11px] font-bold uppercase text-ink-3">{p.slot} · {s.providers[p.providerId].name}</div>
                  <div className="tabular mt-1 text-2xl font-extrabold text-ink">{c.available}<span className="text-sm font-semibold text-ink-3"> available</span></div>
                  <div className="text-xs text-ink-3">{c.planned} planned · {c.locked} confirmed · {c.redeemed} eaten</div>
                </Lnk>
              );
            })}
          </div>
        </div>
      )}

      {/* Popular */}
      <div className="mt-6">
        <SectionTitle>Messes near {dp?.name ?? "you"}</SectionTitle>
        <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-2">
          {providers.map((p) => {
            const offer = Object.values(s.offers).find((o) => o.providerId === p.id && o.clusterId === student.clusterId);
            return (
              <Lnk key={p.id} href={`/mealpass/provider/${p.id}`} className="w-[210px] shrink-0 overflow-hidden rounded-2xl bg-white shadow-card">
                <FoodImage src={p.image} alt={p.name} className="h-28 w-full" />
                <div className="p-3">
                  <div className="truncate text-sm font-extrabold">{p.name}</div>
                  <div className="text-xs text-ink-3">{p.cuisine} · ★ {p.rating} · from {inr(Math.min(...Object.values(p.basePrice).map(Number)) * 0.97)}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <Chip tone={p.kitchenType === "pure_veg" ? "good" : "warn"}>{p.kitchenType === "pure_veg" ? "Veg-only kitchen" : "Mixed kitchen"}</Chip>
                    {offer && <Chip tone={offer.status === "live" ? "brand" : "neutral"}>Delivery {offer.status === "live" ? "live" : offer.status === "waitlist" ? `waitlist ${offerCommitted(s, offer.id)}/${offerThreshold(s, offer.id)}` : "limited"}</Chip>}
                  </div>
                </div>
              </Lnk>
            );
          })}
        </div>
      </div>

      <div className="mx-4 mb-4 mt-4 rounded-2xl bg-white p-3 text-[11px] leading-relaxed text-ink-3">
        <CalendarClock size={12} className="mr-1 inline" /> MealPass is a concept for Swiggy Food for Thought Challenge 2.0. Names, prices and ratings are sample data. This is not a live Swiggy product.
      </div>

      <SkipSheet mealId={skipId} onClose={() => setSkipId(null)} />
      <EditSheet mealId={editId} onClose={() => setEditId(null)} />
      <ProfilePicker open={pickProfile} onClose={() => setPickProfile(false)} />
    </div>
  );
}

function ProfilePicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useApp((x) => x.state);
  const replace = useApp((x) => x.replace);
  const ids = ["s_aarav", "s_meera", "s_karan"];
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-5 shadow-lift">
        <h3 className="mb-1 text-base font-extrabold">Demo profile</h3>
        <p className="mb-3 text-xs text-ink-3">Switch between sample students to see how dietary rules and passes change what you can choose.</p>
        <div className="space-y-2">
          {ids.map((id) => {
            const st = s.students[id];
            return (
              <button
                key={id}
                onClick={() => {
                  replace({ ...s, activeStudentId: id });
                  onClose();
                }}
                className={`flex w-full items-center justify-between rounded-2xl border p-3 text-left ${s.activeStudentId === id ? "border-swiggy bg-swiggy-50" : "border-line"}`}
              >
                <div>
                  <div className="text-sm font-extrabold">{st.name}</div>
                  <div className="text-xs text-ink-3">
                    {st.dietType.replace("_", " ")}
                    {st.allergens.length ? ` · allergic to ${st.allergens.join(", ")}` : ""} · {studentPasses(s, id).length} passes
                  </div>
                </div>
                {s.activeStudentId === id && <Chip tone="brand">Active</Chip>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
