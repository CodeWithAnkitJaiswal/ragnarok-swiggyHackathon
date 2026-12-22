/**
 * Types for the Swiggy MCP tools this prototype uses. They mirror the OFFICIAL reference pages
 * (https://mcp.swiggy.com/builders/docs/reference/), read on the build date. Nothing here is invented:
 * where a request shape is not documented (for example the items inside `cartItems`), the field is
 * marked INFERRED and kept minimal.
 */

export interface Envelope<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: { message: string };
}

export interface SavedAddress {
  id: string;
  addressLine: string;
  phoneNumber: string;
  addressCategory?: string;
  addressTag?: string;
}

/** get_addresses -> data (Swiggy Food and Instamart). */
export interface GetAddressesData {
  addresses: SavedAddress[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number; hasMore: boolean };
  resolution: {
    defaultAddressId?: string;
    resolutionSource: "explicit_user_address" | "user_selected_address" | "ranked_saved_address" | "requested_address_not_found" | "no_saved_address";
    needsUserClarification: boolean;
    candidateAddressIds: string[];
    scoreUsed?: number;
  };
}

export interface SearchMenuArgs {
  query: string;
  addressId?: string;
  latitude?: number;
  longitude?: number;
  restaurantIdOfAddedItem?: string;
  vegFilter?: 0 | 1;
  offset?: number;
}

export interface MenuItemSummary {
  name: string;
  price?: number;
  isVeg?: boolean;
  menu_item_id?: string;
  inStock?: number;
  restaurant_id?: string;
  restaurant_name?: string;
  imageUrl?: string;
  rating?: string | number;
  totalRatings?: string;
  hasVariants?: boolean;
  hasAddons?: boolean;
  isBestseller?: boolean;
}

/** search_menu -> data. */
export interface SearchMenuData {
  items: MenuItemSummary[];
  query: string;
  restaurantIdOfAddedItem?: string;
  totalItems: number;
  hasMore: boolean;
  nextOffset?: number;
}

export interface UpdateFoodCartArgs {
  restaurantId: string;
  /** INFERRED from the cart response (menu_item_id, quantity). The request item shape is not documented on the reference page. */
  cartItems: { menu_item_id: string; quantity: number }[];
  addressId?: string;
  restaurantName?: string;
  cutleryOptIn?: boolean;
}

export interface FoodCartItem {
  menu_item_id: string;
  name: string;
  imageUrl?: string;
  quantity: number;
  is_veg?: boolean | string | number;
  subtotal: number;
  total: number;
  final_price: number;
  in_stock?: boolean;
}

export interface FoodCartData {
  cart_id?: string;
  result?: string;
  restaurant?: { id?: string; name?: string; area?: string; deliverySubtitle?: string } | null;
  items?: FoodCartItem[];
  item_count?: number;
  pricing?: { item_total: number; delivery_charge: number; delivery_charge_strikeoff?: number; taxes_and_charges: number; to_pay: number };
  offers?: { coupon_applied?: string | null; coupon_discount?: number; free_delivery_applied?: boolean };
}

/** update_food_cart and get_food_cart wrap the cart in { data, statusCode, statusMessage }. */
export interface FoodCartResponse {
  data?: FoodCartData;
  statusCode?: number;
  statusMessage?: string;
}

export interface PlaceFoodOrderArgs {
  addressId: string;
  paymentMethod?: string;
  intentApp?: string;
  generateUPIQR?: boolean;
  noteToRestaurant?: string;
}

/** place_food_order -> data: either an immediate success (COD / Swiggy Money) or UPI PENDING_PAYMENT. */
export type PlaceFoodOrderData =
  | {
      orderId: string | null;
      status: string;
      normalizedStatus: "success";
      restaurantName: string | null;
      totalAmount: number | string | null;
      estimatedDelivery: string | null;
      deliveryAddress: string | null;
    }
  | {
      orderId: string;
      paasId: string;
      transactionId: string;
      upiIntentUrl: string;
      bridgeUrl: string;
      isQrFlow: boolean;
      pollingIntervalInMs: number;
      maxTimeToPollForInMs: number;
      paymentMethod: "UPI";
      status: "PENDING_PAYMENT";
      normalizedStatus: "pending";
      totalAmount?: number;
      restaurantName?: string | null;
      deliveryAddress?: string | null;
      addressId: string;
    };

export interface TrackFoodOrderData {
  orders: {
    orderId: string;
    title: string;
    subtitle: string;
    etaText?: string;
    orderStatus: string;
    progressPercentage?: string;
    pollingDuration?: string;
  }[];
  statusMessage?: string;
}

/** Instamart search_products -> data. */
export interface InstamartVariation {
  spinId: string;
  skuId: string;
  quantityDescription: string;
  displayName: string;
  brandName: string;
  price: { mrp: number; offerPrice: number; unitLevelPrice?: string };
  isInStockAndAvailable: boolean;
  imageUrl?: string;
  vegClassifier?: string;
}
export interface SearchProduct {
  displayName: string;
  brand: string;
  inStock: boolean;
  isAvail: boolean;
  productId: string;
  parentProductId: string;
  variations: InstamartVariation[];
}
export interface SearchProductsData {
  nextOffset: string;
  products: SearchProduct[];
  similarProducts?: SearchProduct[];
}

export type McpMode = "live" | "mock";

export interface McpResult<T> {
  ok: boolean;
  mode: McpMode;
  tool: string;
  server: "food" | "instamart";
  data?: T;
  error?: string;
  /** True when live was requested but the call fell back to the documented-schema mock. */
  fellBack?: boolean;
}

export interface SwiggyMcpClient {
  readonly requested: "live" | "mock" | "auto";
  getAddresses(): Promise<McpResult<GetAddressesData>>;
  searchMenu(args: SearchMenuArgs): Promise<McpResult<SearchMenuData>>;
  updateFoodCart(args: UpdateFoodCartArgs): Promise<McpResult<FoodCartResponse>>;
  getFoodCart(): Promise<McpResult<FoodCartResponse>>;
  placeFoodOrder(args: PlaceFoodOrderArgs): Promise<McpResult<PlaceFoodOrderData>>;
  checkPaymentStatus(args: { orderId: string }): Promise<McpResult<{ status: "PENDING" | "SUCCESS" | "FAILED"; message: string }>>;
  confirmOrder(args: { orderId: string }): Promise<McpResult<{ orderId: string; status: string; estimatedDelivery?: string }>>;
  trackFoodOrder(args: { orderId?: string }): Promise<McpResult<TrackFoodOrderData>>;
  searchProducts(args: { query: string; addressId?: string }): Promise<McpResult<SearchProductsData>>;
}
