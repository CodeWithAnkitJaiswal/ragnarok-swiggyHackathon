"use client";

import { AlertTriangle, CheckCircle2, MapPin, Search } from "lucide-react";
import { useState } from "react";
import { Button, Chip, McpChip, PoweredBySwiggy, inr, toast } from "@/components/ui";
import { PageHeader, useStudent } from "@/components/student/common";
import { McpStatusChip } from "@/components/student/McpStatus";
import { getMcp, type FoodCartData, type MenuItemSummary, type SavedAddress } from "@/mcp";
import { useApp } from "@/store/app";
import { redeemBackupCoupon } from "@/domain";

type Step = "address" | "search" | "cart" | "pay" | "track";

/**
 * Backup Meal. When a mess cancels or a delivery fails, the student can order from Swiggy Food.
 * REAL (or documented-schema mock) MCP: get_addresses, search_menu, update_food_cart, get_food_cart,
 * place_food_order, check_payment_status, confirm_order, track_food_order.
 * SIMULATED MealPass: the backup credit that reduces what the student pays (a Swiggy coupon cannot be created through MCP).
 */
export default function Backup() {
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const coupon = s.coupons.find((c) => c.studentId === student.id && c.status === "issued");
  const [step, setStep] = useState<Step>("address");
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [addressId, setAddressId] = useState<string>("");
  const [items, setItems] = useState<MenuItemSummary[]>([]);
  const [cart, setCart] = useState<FoodCartData | null>(null);
  const [orderId, setOrderId] = useState<string>("");
  const [progress, setProgress] = useState<{ title: string; subtitle: string; pct: number; eta?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [payNote, setPayNote] = useState("");
  const budget = coupon?.value ?? s.config.backupCouponValue;
  const mcp = getMcp();
  const veg = student.dietType !== "non_veg" && student.dietType !== "eggetarian";

  const loadAddresses = async () => {
    setBusy(true);
    const r = await mcp.getAddresses();
    setBusy(false);
    if (!r.ok || !r.data) return toast(r.error ?? "Could not load addresses", "bad");
    setAddresses(r.data.addresses);
    setAddressId(r.data.resolution.defaultAddressId ?? r.data.addresses[0]?.id ?? "");
  };

  const search = async () => {
    setBusy(true);
    const r = await mcp.searchMenu({ query: "thali", addressId, vegFilter: veg ? 1 : 0 });
    setBusy(false);
    if (!r.ok || !r.data) return toast(r.error ?? "Search failed", "bad");
    setItems(r.data.items.filter((i) => (i.price ?? 0) > 0));
    setStep("search");
  };

  const addToCart = async (item: MenuItemSummary) => {
    if (!item.restaurant_id || !item.menu_item_id) return;
    setBusy(true);
    const u = await mcp.updateFoodCart({ restaurantId: item.restaurant_id, restaurantName: item.restaurant_name, cartItems: [{ menu_item_id: item.menu_item_id, quantity: 1 }], addressId });
    if (!u.ok) {
      setBusy(false);
      return toast(u.error ?? "Could not update the cart", "bad");
    }
    // The tool has no UI: the documented follow-up is get_food_cart.
    const c = await mcp.getFoodCart();
    setBusy(false);
    if (!c.ok || !c.data?.data) return toast(c.error ?? "Could not read the cart", "bad");
    setCart(c.data.data);
    setStep("cart");
  };

  const placeOrder = async () => {
    setBusy(true);
    const p = await mcp.placeFoodOrder({ addressId, paymentMethod: "UPI" });
    if (!p.ok || !p.data) {
      setBusy(false);
      return toast(p.error ?? "Could not place the order", "bad");
    }
    const d = p.data;
    setOrderId(d.orderId ?? "");
    if (d.normalizedStatus === "pending") {
      // UPI: the order is NOT placed yet. Poll for payment, then confirm. Never announce success early.
      setStep("pay");
      setPayNote("Complete the payment in your UPI app. Waiting for confirmation…");
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 800));
        const st = await mcp.checkPaymentStatus({ orderId: d.orderId! });
        if (st.data?.status === "SUCCESS") break;
      }
      const c = await mcp.confirmOrder({ orderId: d.orderId! });
      if (!c.ok) {
        setBusy(false);
        return toast(c.error ?? "Payment could not be confirmed", "bad");
      }
    }
    if (coupon) run((st) => redeemBackupCoupon(st, { couponId: coupon.id, key: `coupon:${coupon.id}` }));
    setBusy(false);
    setStep("track");
    pollTrack(d.orderId ?? undefined);
  };

  const pollTrack = async (id?: string) => {
    for (let i = 0; i < 12; i++) {
      const t = await mcp.trackFoodOrder({ orderId: id });
      const o = t.data?.orders[0];
      if (o) {
        const pct = Number(o.progressPercentage ?? 0);
        setProgress({ title: o.title, subtitle: o.subtitle, pct, eta: o.etaText });
        if (pct >= 100) return;
      }
      await new Promise((r) => setTimeout(r, 4000));
    }
  };

  const toPay = cart?.pricing?.to_pay ?? 0;
  const credit = Math.min(budget, toPay);

  return (
    <div className="pb-8">
      <PageHeader title="Backup meal" sub="Order from Swiggy Food when your mess cannot serve you" />
      <div className="space-y-4 px-4 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <McpStatusChip />
          <Chip tone="neutral">Backup credit is simulated</Chip>
        </div>

        {coupon ? (
          <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle size={14} className="mr-1 inline" /> Your meal was cancelled. Your credit is restored and you have a <b>{inr(coupon.value)}</b> backup credit, funded by the {coupon.fundedBy === "provider" ? "kitchen" : "platform"}.
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-3 text-sm text-ink-2 shadow-card">You do not have a backup credit right now. You can still browse. This flow is used after a missed delivery or a kitchen fault.</div>
        )}

        {step === "address" && (
          <section className="space-y-3 rounded-2xl bg-white p-4 shadow-card">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">1. Delivery address</h3>
              <PoweredBySwiggy />
            </div>
            {addresses.length === 0 ? (
              <Button onClick={loadAddresses} disabled={busy} data-testid="load-addresses"><MapPin size={14} /> Load my Swiggy addresses</Button>
            ) : (
              <>
                <div className="space-y-2">
                  {addresses.map((a) => (
                    <button key={a.id} onClick={() => setAddressId(a.id)} className={`w-full rounded-xl border p-3 text-left ${addressId === a.id ? "border-swiggy bg-swiggy-50" : "border-line"}`}>
                      <div className="text-xs font-bold text-ink-3">{a.addressTag ?? a.addressCategory ?? "Address"}</div>
                      <div className="text-sm font-semibold">{a.addressLine}</div>
                    </button>
                  ))}
                </div>
                <Button onClick={search} disabled={busy || !addressId} data-testid="find-meals"><Search size={14} /> Find meals near me</Button>
              </>
            )}
            <p className="text-[11px] text-ink-3">{veg ? "Showing vegetarian dishes only. " : ""}Swiggy Food restaurants publish their own dietary details. MealPass cannot verify allergen safety for them.</p>
          </section>
        )}

        {step === "search" && (
          <section className="space-y-2 rounded-2xl bg-white p-4 shadow-card">
            <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">2. Pick a meal</h3><PoweredBySwiggy /></div>
            {items.length === 0 && <p className="text-sm text-ink-3">No dishes found.</p>}
            {items.map((i) => (
              <div key={i.menu_item_id} className="flex items-center justify-between rounded-xl border border-line p-3">
                <div>
                  <div className="text-sm font-extrabold">{i.name}</div>
                  <div className="text-xs text-ink-3">{i.restaurant_name}{i.isVeg ? " · veg" : " · non-veg"}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-extrabold">{inr(i.price ?? 0)}</div>
                  <Button size="sm" className="mt-1" disabled={busy} onClick={() => addToCart(i)}>Add</Button>
                </div>
              </div>
            ))}
          </section>
        )}

        {step === "cart" && cart && (
          <section className="space-y-3 rounded-2xl bg-white p-4 shadow-card">
            <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">3. Your cart</h3><PoweredBySwiggy /></div>
            <div className="text-sm font-bold">{cart.restaurant?.name}</div>
            {cart.items?.map((i) => (
              <div key={i.menu_item_id} className="flex justify-between text-sm"><span>{i.quantity} × {i.name}</span><b>{inr(i.final_price)}</b></div>
            ))}
            <div className="space-y-1 border-t border-line pt-2 text-sm">
              <div className="flex justify-between text-ink-2"><span>Item total</span><span>{inr(cart.pricing?.item_total ?? 0)}</span></div>
              <div className="flex justify-between text-ink-2"><span>Delivery</span><span>{inr(cart.pricing?.delivery_charge ?? 0)}</span></div>
              <div className="flex justify-between text-ink-2"><span>Taxes and charges</span><span>{inr(cart.pricing?.taxes_and_charges ?? 0)}</span></div>
              <div className="flex justify-between font-extrabold"><span>To pay at Swiggy</span><span>{inr(toPay)}</span></div>
              {coupon && <div className="flex justify-between text-good"><span>MealPass backup credit (simulated)</span><span>−{inr(credit)}</span></div>}
            </div>
            <label className="flex items-start gap-2 rounded-xl bg-wash p-3 text-xs">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 accent-[var(--color-swiggy)]" data-testid="confirm-address" />
              <span>Your order will be delivered to: <b>{addresses.find((a) => a.id === addressId)?.addressLine}</b>. I want to place this order.</span>
            </label>
            <Button className="w-full" size="lg" disabled={!confirmed || busy} onClick={placeOrder} data-testid="place-order">Place order</Button>
            <p className="text-[11px] text-ink-3">Orders placed through Swiggy cannot be cancelled from here. Cancellation is only possible in the Swiggy app.</p>
          </section>
        )}

        {step === "pay" && (
          <section className="space-y-3 rounded-2xl bg-white p-4 text-center shadow-card">
            <h3 className="text-sm font-extrabold">4. Payment</h3>
            <PoweredBySwiggy className="mx-auto" />
            <p className="text-sm text-ink-2">{payNote}</p>
            <p className="text-[11px] text-ink-3">Your order is not placed until payment succeeds and Swiggy confirms it.</p>
          </section>
        )}

        {step === "track" && (
          <section className="space-y-3 rounded-2xl bg-white p-4 shadow-card" data-testid="backup-tracking">
            <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">Order confirmed</h3><PoweredBySwiggy /></div>
            <div className="flex items-center gap-2 text-sm font-bold text-good"><CheckCircle2 size={18} /> Swiggy order placed{orderId ? ` (${orderId})` : ""}</div>
            {progress ? (
              <>
                <div className="text-sm font-extrabold">{progress.title}</div>
                <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-swiggy transition-all" style={{ width: `${progress.pct}%` }} /></div>
                <div className="text-xs text-ink-3">{progress.subtitle} · {progress.eta}</div>
              </>
            ) : (
              <p className="text-xs text-ink-3">Fetching live status…</p>
            )}
          </section>
        )}

        <p className="text-[11px] text-ink-3">
          Which parts are real? The address, search, cart, payment status and tracking use the documented Swiggy MCP tools. When the service is not reachable they use a mock with the same shapes, and the chip above says so. <McpChip kind="sim" className="ml-1" /> marks MealPass features that MCP does not provide.
        </p>
      </div>
    </div>
  );
}
