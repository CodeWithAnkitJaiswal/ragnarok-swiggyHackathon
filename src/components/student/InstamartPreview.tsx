"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { Button, Chip, PoweredByInstamart, inr } from "@/components/ui";
import { McpStatusChip } from "@/components/student/McpStatus";
import { getMcp, type SearchProduct } from "@/mcp";

/** Phase 2 preview: a read-only Instamart product search. No cart, no order. */
export function InstamartPreview() {
  const [q, setQ] = useState("oats");
  const [products, setProducts] = useState<SearchProduct[] | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const r = await getMcp().searchProducts({ query: q });
    setBusy(false);
    setProducts(r.data?.products ?? []);
  };
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white p-3.5" data-testid="instamart-preview">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">Pantry restock via Instamart</h3>
        <Chip>Phase 2 preview</Chip>
      </div>
      <p className="mt-1 text-xs text-ink-3">Read-only product search. Ordering, scheduling and consolidated delivery with meals are not supported by the MCP tools today, so they are not part of the MVP.</p>
      <div className="mt-2 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 rounded-xl border border-line px-3 py-2 text-sm" aria-label="Search Instamart" />
        <Button size="sm" onClick={go} disabled={busy}><Search size={13} /> Search</Button>
      </div>
      <div className="mt-2 flex items-center gap-2"><McpStatusChip /><PoweredByInstamart /></div>
      {products && (
        <ul className="mt-2 space-y-1.5">
          {products.length === 0 && <li className="text-xs text-ink-3">No products found.</li>}
          {products.slice(0, 5).map((p) => {
            const v = p.variations[0];
            return (
              <li key={p.productId} className="flex justify-between rounded-lg bg-wash px-3 py-2 text-sm">
                <span>{p.displayName} <span className="text-xs text-ink-3">{v?.quantityDescription}</span></span>
                <b>{inr(v?.price.offerPrice ?? 0)}</b>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
