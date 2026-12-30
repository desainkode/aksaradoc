import { useId, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface ToolProps {
  label: string;
  children: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function Tool({ label, children, active, disabled, onClick }: ToolProps) {
  return <button type="button" title={label} aria-label={label} aria-pressed={active}
    disabled={disabled} onMouseDown={e => e.preventDefault()} onClick={onClick}>{children}</button>;
}

// Native popovers escape the scrolling ribbon and support Escape and click-away.
export function Menu({ label, icon, children, wide = false }: {
  label: string; icon?: ReactNode; children: ReactNode; wide?: boolean;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button type="button" ref={trigger} title={label} aria-label={label} popoverTarget={id}
      onMouseDown={e => e.preventDefault()}>{icon}<ChevronDown className="!w-3" /></button>
    <div popover="auto" id={id} aria-label={label} className={"home-menu" + (wide ? " wide" : "")}
      onToggle={event => {
        const menu = event.currentTarget;
        if (!menu.matches(":popover-open")) return;
        const rect = trigger.current!.getBoundingClientRect();
        menu.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - menu.offsetWidth - 8)) + "px";
        const below=window.innerHeight-rect.bottom-10,above=rect.top-10;
        const up=below<Math.min(menu.scrollHeight,240) && above>below;
        menu.style.maxHeight=Math.max(0,up?above:below)+"px";
        menu.style.top=(up?Math.max(4,rect.top-menu.offsetHeight-3):rect.bottom+3)+"px";
      }}
      onClick={event => {
        const button = (event.target as Element).closest("button");
        if (button && !button.hasAttribute("data-stay")) event.currentTarget.hidePopover();
      }}>
      {children}
    </div>
  </>;
}

export function Choices({ values, choose }: { values: string[]; choose: (value: string) => void }) {
  return values.map(value => <button type="button" key={value} onClick={() => choose(value)}>{value}</button>);
}
