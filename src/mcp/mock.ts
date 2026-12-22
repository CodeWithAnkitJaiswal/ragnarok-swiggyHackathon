import type {
  FoodCartData,
  FoodCartResponse,
  GetAddressesData,
  McpResult,
  MenuItemSummary,
  PlaceFoodOrderArgs,
  PlaceFoodOrderData,
  SearchMenuArgs,
  SearchMenuData,
  SearchProductsData,
  SwiggyMcpClient,
  TrackFoodOrderData,
  UpdateFoodCartArgs,
} from "./types";

/**
 * Mock adapter. Returns data in the DOCUMENTED Swiggy MCP shapes so the same UI code works against the
 * live service. Restaurants, dishes, prices and addresses are fictional sample data, not Swiggy data.
 */

const R1 = { id: "mock-rest-1", name: "Tiwari Bhojnalaya (sample)", area: "Kalyanpur" };
const R2 = { id: "mock-rest-2", name: "Roll Junction (sample)", area: "Kalyanpur" };

const ITEMS: MenuItemSummary[] = [
  { menu_item_id: "mock-item-1", name: "Veg Thali", price: 99, isVeg: true, restaurant: R1 },
  { menu_item_id: "mock-item-2", name: "Dal Chawal", price: 79, isVeg: true, restaurant: R1 },
  { menu_item_id: "mock-item-3", name: "Chole Bhature", price: 89, isVeg: true, restaurant: R1 },
  { menu_item_id: "mock-item-4", name: "Egg Biryani", price: 119, isVeg: false, restaurant: R1 },
  { menu_item_id: "mock-item-5", name: "Chicken Thali", price: 149, isVeg: false, restaurant: R1 },
  { menu_item_id: "mock-item-6", name: "Paneer Roll", price: 109, isVeg: true, restaurant: R2 },
  { menu_item_id: "mock-item-7", name: "Veg Thali Combo", price: 129, isVeg: true, restaurant: R2 },
  { menu_item_id: "mock-item-8", name: "Egg Roll", price: 79, isVeg: false, restaurant: R2 },
].map((i) => {
  const { restaurant, ...rest } = i as typeof i & { restaurant: typeof R1 };
  return { ...rest, inStock: 1, restaurant_id: restaurant.id, restaurant_name: restaurant.name, rating: 4.1, hasVariants: false, hasAddons: false } as MenuItemSummary;
});

const PRODUCTS = [
  { id: "mock-prod-1", name: "Rolled Oats", brand: "Sample Brand", qty: "500 g", mrp: 110, offer: 89, veg: "VEG" },
  { id: "mock-prod-2", name: "Peanut Butter", brand: "Sample Brand", qty: "340 g", mrp: 220, offer: 189, veg: "VEG" },
  { id: "mock-prod-3", name: "Mixed Dry Fruits", brand: "Sample Brand", qty: "200 g", mrp: 280, offer: 249, veg: "VEG" },
  { id: "mock-prod-4", name: "Bananas", brand: "Fresh", qty: "6 pcs", mrp: 55, offer: 49, veg: "VEG" },
  { id: "mock-prod-5", name: "Eggs", brand: "Farm Fresh", qty: "6 pcs", mrp: 60, offer: 54, veg: "NON_VEG" },
];

function ok<T>(tool: string, data: T, server: "food" | "instamart" = "food"): McpResult<T> {
  return { ok: true, mode: "mock", tool, server, data };
}

interface MockState {
  cart: { restaurantId: string; name: string; items: { id: string; qty: number }[] } | null;
  orders: Record<string, { placedAt: number; total: number; restaurant: string }>;
  polls: Record<string, number>;
}
const g = globalThis as unknown as { __mealpassMock?: MockState };
const state = (): MockState => (g.__mealpassMock ??= { cart: null, orders: {}, polls: {} });

function cartResponse(): FoodCartResponse {
  const c = state().cart;
  if (!c) return { data: { items: [], item_count: 0, result: "Cart is empty" }, statusCode: 0, statusMessage: "ok" };
  const items = c.items.map((l) => {
    const it = ITEMS.find((x) => x.menu_item_id === l.id)!;
    const subtotal = (it.price ?? 0) * l.qty;
    return { menu_item_id: l.id, name: it.name, quantity: l.qty, is_veg: it.isVeg, subtotal, total: subtotal, final_price: subtotal, in_stock: true };
  });
  const itemTotal = items.reduce((a, i) => a + i.final_price, 0);
  const delivery = itemTotal >= 199 ? 0 : 25;
  const taxes = Math.round(itemTotal * 0.05 * 100) / 100;
  const data: FoodCartData = {
    cart_id: "mock-cart-1",
    restaurant: { id: c.restaurantId, name: c.name, area: "Kalyanpur" },
    items,
    item_count: items.reduce((a, i) => a + i.quantity, 0),
    pricing: { item_total: itemTotal, delivery_charge: delivery, taxes_and_charges: taxes, to_pay: Math.round((itemTotal + delivery + taxes) * 100) / 100 },
    offers: { coupon_applied: null, coupon_discount: 0, free_delivery_applied: delivery === 0 },
  };
  return { data, statusCode: 0, statusMessage: "ok" };
}

export class MockMcpClient implements SwiggyMcpClient {
  readonly requested: "live" | "mock" | "auto";
  constructor(requested: "live" | "mock" | "auto" = "mock") {
    this.requested = requested;
  }

  async getAddresses(): Promise<McpResult<GetAddressesData>> {
    const addresses = [
      { id: "mock-addr-1", addressLine: "Sai Residency PG, Kalyanpur, Kanpur (sample)", phoneNumber: "9XXXXXXXXX", addressCategory: "Home", addressTag: "PG" },
      { id: "mock-addr-2", addressLine: "Department of Commerce, CSJMU campus (sample)", phoneNumber: "9XXXXXXXXX", addressCategory: "Work", addressTag: "College" },
    ];
    return ok("get_addresses", {
      addresses,
      pagination: { page: 1, pageSize: 10, total: addresses.length, totalPages: 1, hasMore: false },
      resolution: { defaultAddressId: "mock-addr-1", resolutionSource: "ranked_saved_address", needsUserClarification: true, candidateAddressIds: addresses.map((a) => a.id) },
    });
  }

  async searchMenu(args: SearchMenuArgs): Promise<McpResult<SearchMenuData>> {
    const q = args.query.trim().toLowerCase();
    let items = ITEMS.filter((i) => !q || i.name.toLowerCase().includes(q) || (i.restaurant_name ?? "").toLowerCase().includes(q) || q === "thali" || q === "meal");
    if (q === "thali" || q === "meal") items = ITEMS.filter((i) => /thali|dal|chole|biryani|roll/i.test(i.name));
    if (args.vegFilter === 1) items = items.filter((i) => i.isVeg);
    if (args.restaurantIdOfAddedItem) items = items.filter((i) => i.restaurant_id === args.restaurantIdOfAddedItem);
    return ok("search_menu", { items, query: args.query, totalItems: items.length, hasMore: false });
  }

  async updateFoodCart(args: UpdateFoodCartArgs): Promise<McpResult<FoodCartResponse>> {
    // Documented behaviour: one restaurant per cart. A different restaurantId replaces the cart.
    state().cart = { restaurantId: args.restaurantId, name: args.restaurantName ?? "Restaurant", items: args.cartItems.map((c) => ({ id: c.menu_item_id, qty: c.quantity })) };
    return ok("update_food_cart", cartResponse());
  }

  async getFoodCart(): Promise<McpResult<FoodCartResponse>> {
    return ok("get_food_cart", cartResponse());
  }

  async placeFoodOrder(args: PlaceFoodOrderArgs): Promise<McpResult<PlaceFoodOrderData>> {
    const cart = cartResponse().data;
    const total = cart?.pricing?.to_pay ?? 0;
    const orderId = `mock-ord-${Date.now().toString(36)}`;
    state().orders[orderId] = { placedAt: 0, total, restaurant: cart?.restaurant?.name ?? "Restaurant" };
    state().polls[orderId] = 0;
    // Documented UPI behaviour: the order is NOT placed until payment succeeds and confirm_order runs.
    return ok("place_food_order", {
      orderId,
      paasId: "mock-paas",
      transactionId: "mock-txn",
      upiIntentUrl: "upi://pay?mock=1",
      bridgeUrl: "https://example.invalid/mock-upi",
      isQrFlow: false,
      pollingIntervalInMs: 800,
      maxTimeToPollForInMs: 10000,
      paymentMethod: "UPI",
      status: "PENDING_PAYMENT",
      normalizedStatus: "pending",
      totalAmount: total,
      restaurantName: cart?.restaurant?.name ?? null,
      deliveryAddress: args.addressId,
      addressId: args.addressId,
    });
  }

  async checkPaymentStatus(args: { orderId: string }) {
    const n = (state().polls[args.orderId] = (state().polls[args.orderId] ?? 0) + 1);
    return ok("check_payment_status", { status: n >= 2 ? ("SUCCESS" as const) : ("PENDING" as const), message: n >= 2 ? "Payment received (mock)" : "Waiting for payment (mock)" });
  }

  async confirmOrder(args: { orderId: string }) {
    const o = state().orders[args.orderId];
    if (o) o.placedAt = Date.now();
    state().cart = null;
    return ok("confirm_order", { orderId: args.orderId, status: "CONFIRMED", estimatedDelivery: "30 to 35 min (mock)" });
  }

  async trackFoodOrder(args: { orderId?: string }): Promise<McpResult<TrackFoodOrderData>> {
    const entries = Object.entries(state().orders).filter(([id, o]) => (!args.orderId || id === args.orderId) && o.placedAt > 0);
    const orders = entries.map(([orderId, o]) => {
      const secs = (Date.now() - o.placedAt) / 1000;
      const pct = Math.min(100, Math.round((secs / 45) * 100));
      const status = pct < 35 ? "Preparing" : pct < 100 ? "Out for delivery" : "Delivered";
      return { orderId, title: o.restaurant, subtitle: status, etaText: pct < 100 ? "Arriving soon (mock)" : "Delivered (mock)", orderStatus: status.toUpperCase().replace(/ /g, "_"), progressPercentage: String(pct), pollingDuration: "5000" };
    });
    return ok("track_food_order", { orders, statusMessage: orders.length ? "Active order (mock)" : "No active orders" });
  }

  async searchProducts(args: { query: string }): Promise<McpResult<SearchProductsData>> {
    const q = args.query.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => !q || p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q));
    return ok(
      "search_products",
      {
        nextOffset: "0",
        products: list.map((p) => ({
          displayName: p.name,
          brand: p.brand,
          inStock: true,
          isAvail: true,
          productId: p.id,
          parentProductId: p.id,
          variations: [{ spinId: `${p.id}-spin`, skuId: `${p.id}-sku`, quantityDescription: p.qty, displayName: p.name, brandName: p.brand, price: { mrp: p.mrp, offerPrice: p.offer }, isInStockAndAvailable: true, vegClassifier: p.veg }],
        })),
      },
      "instamart",
    );
  }
}
