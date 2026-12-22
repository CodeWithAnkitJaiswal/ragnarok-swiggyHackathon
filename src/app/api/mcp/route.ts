import { NextResponse } from "next/server";

/**
 * Optional server-side proxy to the Swiggy MCP servers. It only does anything when SWIGGY_MCP_ACCESS_TOKEN
 * is set in the environment. Without it the route reports `configured: false` and the client uses the
 * documented-schema mock. The default base URL is the STAGING host (seeded data, no real orders).
 *
 * Status: written from the public documentation and NOT yet exercised against the live service [U].
 * Swiggy MCP uses OAuth 2.1 with PKCE and Dynamic Client Registration. This prototype does not implement
 * the browser OAuth dance; a token obtained through Swiggy's builder access can be supplied for local use.
 */

const BASE = process.env.SWIGGY_MCP_BASE_URL ?? "https://mcp-staging.swiggy.com";
const TOKEN = process.env.SWIGGY_MCP_ACCESS_TOKEN;
const ALLOWED_TOOLS = new Set([
  "get_addresses",
  "search_menu",
  "update_food_cart",
  "get_food_cart",
  "place_food_order",
  "check_payment_status",
  "confirm_order",
  "track_food_order",
  "search_products",
]);

const sessions: Record<string, string | undefined> = {};

async function rpc(server: "food" | "im", body: unknown, sessionId?: string) {
  const res = await fetch(`${BASE}/${server}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${TOKEN}`,
      ...(sessionId ? { "Mcp-Session-Id": sessionId } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let json: unknown = null;
  if (res.headers.get("content-type")?.includes("text/event-stream")) {
    const line = text.split("\n").find((l) => l.startsWith("data:"));
    if (line) json = JSON.parse(line.slice(5).trim());
  } else if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { res, json: json as { result?: { structuredContent?: unknown; content?: { text?: string }[]; isError?: boolean }; error?: { message?: string } } | null };
}

async function session(server: "food" | "im"): Promise<string | undefined> {
  if (sessions[server]) return sessions[server];
  const init = await rpc(server, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "mealpass-concept", version: "0.1.0" } },
  });
  const id = init.res.headers.get("mcp-session-id") ?? undefined;
  await rpc(server, { jsonrpc: "2.0", method: "notifications/initialized" }, id);
  sessions[server] = id;
  return id;
}

export async function GET() {
  return NextResponse.json({ configured: Boolean(TOKEN), base: BASE, staging: BASE.includes("staging") });
}

export async function POST(req: Request) {
  if (!TOKEN) return NextResponse.json({ ok: false, error: "MCP access token not configured" }, { status: 503 });
  let payload: { server?: string; tool?: string; args?: Record<string, unknown> };
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const server = payload.server === "im" ? "im" : "food";
  const tool = String(payload.tool ?? "");
  if (!ALLOWED_TOOLS.has(tool)) return NextResponse.json({ ok: false, error: "Tool not allowed" }, { status: 400 });
  // Real orders are blocked unless explicitly enabled and not on staging.
  if ((tool === "place_food_order" || tool === "confirm_order") && process.env.SWIGGY_MCP_ALLOW_REAL_ORDERS !== "true" && !BASE.includes("staging")) {
    return NextResponse.json({ ok: false, error: "Real orders are disabled in this prototype" }, { status: 403 });
  }
  try {
    const sid = await session(server);
    const out = await rpc(server, { jsonrpc: "2.0", id: Date.now(), method: "tools/call", params: { name: tool, arguments: payload.args ?? {} } }, sid);
    if (out.json?.error) return NextResponse.json({ ok: false, error: out.json.error.message ?? "MCP error" }, { status: 502 });
    const r = out.json?.result;
    if (!r) return NextResponse.json({ ok: false, error: `No result (HTTP ${out.res.status})` }, { status: 502 });
    if (r.isError) return NextResponse.json({ ok: false, error: r.content?.[0]?.text ?? "Tool error" }, { status: 502 });
    let data = r.structuredContent as { success?: boolean; data?: unknown } | undefined;
    if (!data && r.content?.[0]?.text) {
      try {
        data = JSON.parse(r.content[0].text);
      } catch {
        data = undefined;
      }
    }
    if (!data) return NextResponse.json({ ok: false, error: "Empty structured content" }, { status: 502 });
    return NextResponse.json({ ok: true, data: data.data ?? data });
  } catch (e) {
    sessions[server] = undefined;
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "MCP request failed" }, { status: 502 });
  }
}
