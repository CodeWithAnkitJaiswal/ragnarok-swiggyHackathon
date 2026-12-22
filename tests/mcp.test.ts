import { describe, expect, it } from "vitest";
import { MockMcpClient } from "@/mcp/mock";

describe("MCP mock adapter (documented schemas, AC-20)", () => {
  const m = new MockMcpClient("mock");

  it("get_addresses returns the documented envelope fields", async () => {
    const r = await m.getAddresses();
    expect(r.ok).toBe(true);
    expect(r.mode).toBe("mock");
    expect(r.data!.addresses[0]).toHaveProperty("id");
    expect(r.data!.addresses[0]).toHaveProperty("addressLine");
    expect(r.data!.pagination).toMatchObject({ page: 1, pageSize: 10, hasMore: false });
    expect(r.data!.resolution.resolutionSource).toBe("ranked_saved_address");
    expect(r.data!.resolution.needsUserClarification).toBe(true); // multiple saved addresses must be confirmed by the user
  });

  it("search_menu honours vegFilter and returns documented item fields", async () => {
    const r = await m.searchMenu({ query: "thali", vegFilter: 1 });
    expect(r.data!.items.length).toBeGreaterThan(0);
    for (const i of r.data!.items) {
      expect(i.isVeg).toBe(true);
      expect(i.menu_item_id).toBeTruthy();
      expect(i.restaurant_id).toBeTruthy();
    }
    expect(r.data).toMatchObject({ hasMore: false });
  });

  it("update_food_cart enforces one restaurant per cart and get_food_cart shows it", async () => {
    const all = (await m.searchMenu({ query: "thali" })).data!.items;
    const a = all.find((i) => i.restaurant_id === "mock-rest-1")!;
    const b = all.find((i) => i.restaurant_id === "mock-rest-2")!;
    await m.updateFoodCart({ restaurantId: a.restaurant_id!, cartItems: [{ menu_item_id: a.menu_item_id!, quantity: 2 }] });
    let cart = (await m.getFoodCart()).data!.data!;
    expect(cart.item_count).toBe(2);
    expect(cart.restaurant?.id).toBe("mock-rest-1");
    await m.updateFoodCart({ restaurantId: b.restaurant_id!, cartItems: [{ menu_item_id: b.menu_item_id!, quantity: 1 }] });
    cart = (await m.getFoodCart()).data!.data!;
    expect(cart.restaurant?.id).toBe("mock-rest-2"); // earlier cart replaced, as documented
    expect(cart.item_count).toBe(1);
    expect(cart.pricing!.to_pay).toBeGreaterThan(cart.pricing!.item_total - 1);
  });

  it("UPI place_food_order returns PENDING_PAYMENT and is not 'placed' until payment succeeds and confirm_order runs", async () => {
    const item = (await m.searchMenu({ query: "dal" })).data!.items[0];
    await m.updateFoodCart({ restaurantId: item.restaurant_id!, cartItems: [{ menu_item_id: item.menu_item_id!, quantity: 1 }] });
    const placed = await m.placeFoodOrder({ addressId: "mock-addr-1", paymentMethod: "UPI" });
    const d = placed.data!;
    expect(d.normalizedStatus).toBe("pending");
    expect("status" in d && d.status).toBe("PENDING_PAYMENT");
    // Not trackable yet: no active order before confirmation.
    expect((await m.trackFoodOrder({ orderId: d.orderId! })).data!.orders).toHaveLength(0);
    const first = await m.checkPaymentStatus({ orderId: d.orderId! });
    expect(first.data!.status).toBe("PENDING");
    const second = await m.checkPaymentStatus({ orderId: d.orderId! });
    expect(second.data!.status).toBe("SUCCESS");
    await m.confirmOrder({ orderId: d.orderId! });
    const tracked = await m.trackFoodOrder({ orderId: d.orderId! });
    expect(tracked.data!.orders).toHaveLength(1);
    expect(tracked.data!.orders[0].orderId).toBe(d.orderId);
  });

  it("Instamart search_products returns variations with SKU-level ids and prices", async () => {
    const r = await m.searchProducts({ query: "oats" });
    expect(r.server).toBe("instamart");
    const p = r.data!.products[0];
    expect(p.variations[0]).toMatchObject({ isInStockAndAvailable: true });
    expect(p.variations[0].price.offerPrice).toBeLessThanOrEqual(p.variations[0].price.mrp);
    expect(p.variations[0].skuId).toBeTruthy();
  });

  it("every call is labelled mock so the UI never presents sample data as live", async () => {
    const calls = [await m.getAddresses(), await m.searchMenu({ query: "x" }), await m.getFoodCart(), await m.searchProducts({ query: "x" })];
    expect(calls.every((c) => c.mode === "mock")).toBe(true);
  });
});
