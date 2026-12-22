"use client";

import { create } from "zustand";
import { MockMcpClient } from "./mock";
import type {
  FoodCartResponse,
  GetAddressesData,
  McpMode,
  McpResult,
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
 * MCP integration entry point.
 *  - NEXT_PUBLIC_MCP_MODE = mock | live | auto (default auto)
 *  - auto: use live only if the server-side proxy reports a configured token, otherwise mock
 *  - any live failure falls back to the documented-schema mock for that call, and the UI says so
 * The prototype never depends on MCP access.
 */

export interface McpLogEntry {
  id: number;
  at: number;
  tool: string;
  server: string;
  mode: McpMode;
  ok: boolean;
  fellBack?: boolean;
  note?: string;
}

interface McpStore {
  log: McpLogEntry[];
  lastMode: McpMode;
  liveConfigured: boolean | null;
  record: (r: McpResult<unknown>) => void;
  setConfigured: (v: boolean) => void;
}

export const useMcpStore = create<McpStore>((set, get) => ({
  log: [],
  lastMode: "mock",
  liveConfigured: null,
  record: (r) => {
    const entry: McpLogEntry = { id: Date.now() + Math.random(), at: Date.now(), tool: r.tool, server: r.server, mode: r.mode, ok: r.ok, fellBack: r.fellBack, note: r.error };
    set({ log: [entry, ...get().log].slice(0, 30), lastMode: r.mode });
  },
  setConfigured: (v) => set({ liveConfigured: v }),
}));

const REQUESTED = ((process.env.NEXT_PUBLIC_MCP_MODE as "live" | "mock" | "auto" | undefined) ?? "auto") as "live" | "mock" | "auto";

class AdaptiveClient implements SwiggyMcpClient {
  readonly requested = REQUESTED;
  private mock = new MockMcpClient(REQUESTED);
  private configured: boolean | null = null;

  private async isLive(): Promise<boolean> {
    if (this.requested === "mock") return false;
    if (this.configured !== null) return this.configured;
    try {
      const r = await fetch("/api/mcp", { cache: "no-store" });
      const j = (await r.json()) as { configured?: boolean };
      this.configured = Boolean(j.configured);
    } catch {
      this.configured = false;
    }
    useMcpStore.getState().setConfigured(this.configured);
    return this.configured;
  }

  private async call<T>(server: "food" | "instamart", tool: string, args: unknown, fallback: () => Promise<McpResult<T>>): Promise<McpResult<T>> {
    let result: McpResult<T>;
    if (await this.isLive()) {
      try {
        const res = await fetch("/api/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ server: server === "food" ? "food" : "im", tool, args }) });
        const j = (await res.json()) as { ok: boolean; data?: T; error?: string };
        if (j.ok && j.data !== undefined) result = { ok: true, mode: "live", tool, server, data: j.data };
        else {
          const fb = await fallback();
          result = { ...fb, fellBack: true, error: j.error };
        }
      } catch (e) {
        const fb = await fallback();
        result = { ...fb, fellBack: true, error: e instanceof Error ? e.message : "request failed" };
      }
    } else result = await fallback();
    useMcpStore.getState().record(result);
    return result;
  }

  getAddresses = (): Promise<McpResult<GetAddressesData>> => this.call("food", "get_addresses", {}, () => this.mock.getAddresses());
  searchMenu = (a: SearchMenuArgs): Promise<McpResult<SearchMenuData>> => this.call("food", "search_menu", a, () => this.mock.searchMenu(a));
  updateFoodCart = (a: UpdateFoodCartArgs): Promise<McpResult<FoodCartResponse>> => this.call("food", "update_food_cart", a, () => this.mock.updateFoodCart(a));
  getFoodCart = (): Promise<McpResult<FoodCartResponse>> => this.call("food", "get_food_cart", {}, () => this.mock.getFoodCart());
  placeFoodOrder = (a: PlaceFoodOrderArgs): Promise<McpResult<PlaceFoodOrderData>> => this.call("food", "place_food_order", a, () => this.mock.placeFoodOrder(a));
  checkPaymentStatus = (a: { orderId: string }) => this.call("food", "check_payment_status", a, () => this.mock.checkPaymentStatus(a));
  confirmOrder = (a: { orderId: string }) => this.call("food", "confirm_order", a, () => this.mock.confirmOrder(a));
  trackFoodOrder = (a: { orderId?: string }): Promise<McpResult<TrackFoodOrderData>> => this.call("food", "track_food_order", a, () => this.mock.trackFoodOrder(a));
  searchProducts = (a: { query: string; addressId?: string }): Promise<McpResult<SearchProductsData>> => this.call("instamart", "search_products", a, () => this.mock.searchProducts(a));
}

let client: SwiggyMcpClient | null = null;
export function getMcp(): SwiggyMcpClient {
  return (client ??= new AdaptiveClient());
}

export * from "./types";
