import { useEffect, useRef, useState } from "react";
import type { Tab } from "./components/TabBar";

type Mode="pinned"|"collapsed"|"floating";

export function useRibbon() {
  const shell=useRef<HTMLDivElement>(null);
  const [mode,setMode]=useState<Mode>("pinned");
  const [tab,setTab]=useState<Tab>("Home");

  function activate(next:Tab) {
    setTab(next);
    setMode(previous=>previous==="pinned" ? previous : "floating");
  }
  function toggle() {
    setMode(previous=>previous==="pinned"?"collapsed":"pinned");
  }
  useEffect(()=>{
    const root=shell.current!;
    const doc=root.ownerDocument;
    function outside(event:Event) {
      const target=event.target;
      if(target instanceof Element && root.contains(target) && target.closest(".aksara-tabs,.aksara-ribbon-shell")) return;
      setMode(previous=>previous==="floating"?"collapsed":previous);
    }
    function keydown(event:KeyboardEvent) {
      const target=event.target;
      if(target instanceof Element && target.closest("dialog")) return;
      const local=target instanceof Element && root.contains(target);
      if(!local && !((target===doc || target===doc.body) && doc.querySelectorAll(".aksara-instance").length===1)) return;
      if(event.key==="F1" && event.ctrlKey && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        if(!event.repeat) toggle();
      } else if(event.key==="Escape" && mode==="floating" && !root.querySelector(":popover-open")) {
        event.preventDefault();
        event.stopPropagation();
        setMode("collapsed");
        root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({preventScroll:true});
      }
    }
    doc.addEventListener("keydown",keydown,true);
    if(mode==="floating") {
      doc.addEventListener("pointerdown",outside,true);
      doc.addEventListener("click",outside,true);
    }
    return ()=>{
      doc.removeEventListener("keydown",keydown,true);
      doc.removeEventListener("pointerdown",outside,true);
      doc.removeEventListener("click",outside,true);
    };
  },[mode]);
  return {shell,mode,tab,activate,toggle,setTab};
}
