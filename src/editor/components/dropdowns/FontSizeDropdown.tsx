import { AArrowDown, AArrowUp } from "lucide-react";
import { Tool } from "./Controls";

export function FontSizeDropdown({ value, choose }: { value: number; choose: (size: number) => void }) {
  return <>
    <select aria-label="Font Size" title="Font Size" value={value}
      onChange={e => choose(Number(e.target.value))}>
      {Array.from({ length: 65 }, (_, i) => <option key={i}>{8 + i}</option>)}
    </select>
    <Tool label="Increase Font Size" disabled={value >= 72} onClick={() => choose(value + 1)}><AArrowUp /></Tool>
    <Tool label="Decrease Font Size" disabled={value <= 8} onClick={() => choose(value - 1)}><AArrowDown /></Tool>
  </>;
}
