import type { ReactNode } from "react";

export function RibbonGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col shrink-0 border-r border-border px-3">
      <div className="flex flex-1 items-center gap-1 text-sm">{children}</div>
      <span className="text-center text-[10px] text-text-secondary">{label}</span>
    </div>
  );
}
