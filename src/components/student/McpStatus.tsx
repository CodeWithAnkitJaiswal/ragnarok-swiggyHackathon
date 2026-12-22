"use client";

import { McpChip } from "@/components/ui";
import { useMcpStore } from "@/mcp";

/** Shows whether the last MCP call hit the live service or the documented-schema mock. */
export function McpStatusChip({ className }: { className?: string }) {
  const last = useMcpStore((s) => s.log[0]);
  const configured = useMcpStore((s) => s.liveConfigured);
  const kind = last ? (last.mode === "live" ? "live" : "mock") : configured ? "live" : "mock";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <McpChip kind={kind} className={className} />
      {last?.fellBack && <span className="text-[10px] font-semibold text-warn">live call failed, showing mock</span>}
    </span>
  );
}
