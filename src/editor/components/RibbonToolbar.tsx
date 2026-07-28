
import type { Editor } from "@tiptap/react";
import { tabId, type Tab } from "./TabBar";
import { HomeTab } from "./tabs/HomeTab";
import { InsertTab } from "./tabs/InsertTab";
import { LayoutTab } from "./tabs/LayoutTab";
import { ViewTab } from "./tabs/ViewTab";
import { ReviewTab } from "./Review";
import { Mailings } from "./Mailings";
import { HeaderFooterTab } from "./tabs/HeaderFooterTab";
import { TableDesignTab } from "./tabs/TableDesignTab";
import { PictureFormatTab } from "./PictureTools";
import { ShapeFormatTab } from "./tabs/ShapeFormatTab";
import { TableLayoutTab } from "./tabs/TableLayoutTab";
import { useParts } from "../runningParts";
import { FileMenu } from "./tabs/FileMenu";
import { ChevronLeft, ChevronRight, ChevronUp, Pin } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

interface Props {
  id: string;
  activeTab: Tab;
  editor: Editor | null;
  mode:"collapsed"|"floating"|"pinned";
  toggle:()=>void;
  locked:boolean;
}

export function RibbonToolbar({ id, activeTab, editor, mode, toggle, locked }: Props) {
  const parts=useParts();
  const panel=useRef<HTMLDivElement>(null);
  const [edges,setEdges]=useState({left:false,right:false});
  useLayoutEffect(()=>{
    const el=panel.current!;
    el.scrollLeft=0;
    const measure=()=>{
      const left=el.scrollLeft>1,right=el.scrollWidth-el.clientWidth-el.scrollLeft>1;
      setEdges(old=>old.left===left && old.right===right?old:{left,right});
    };
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    for(const child of el.children) observer.observe(child);
    el.addEventListener("scroll",measure);
    measure();
    return ()=>{observer.disconnect();el.removeEventListener("scroll",measure);};
  },[activeTab,mode,editor]);
  function scroll(direction:number){
    const el=panel.current!;
    el.scrollBy({left:direction*el.clientWidth*.8,behavior:"smooth"});
  }
  const label=mode==="pinned"?"Collapse the Ribbon (Ctrl+F1)":"Pin the Ribbon (Ctrl+F1)";
  return (
    <div className="aksara-ribbon-shell" data-mode={mode} hidden={mode==="collapsed"}>
    <div ref={panel} id={id + "-panel"} role="tabpanel" aria-labelledby={tabId(id,activeTab)} inert={locked}
      className="aksara-ribbon flex shrink-0 h-24 bg-ribbon border-b border-border py-2 overflow-x-auto"
      onKeyDown={event => {
        if (event.key === "Escape") editor?.commands.focus();
      }}>
      {parts.body && activeTab === "File" && <FileMenu />}
      {parts.body && activeTab === "Review" && <ReviewTab editor={parts.body}/>}
      {editor && <div hidden={activeTab!=="Mailings"}><Mailings editor={editor}/></div>}
      {activeTab === "Header & Footer" && <HeaderFooterTab />}
      {editor && activeTab==="Table Design" && <TableDesignTab editor={editor}/>}
      {editor && activeTab==="Picture Format" && <PictureFormatTab editor={editor}/>}
      {editor && activeTab==="Shape Format" && <ShapeFormatTab editor={editor}/>}
      {editor && activeTab==="Table Layout" && <TableLayoutTab editor={editor}/>}
      {editor && <div hidden={activeTab !== "Home"}><HomeTab key={parts.editing} editor={editor} /></div>}
      {editor && activeTab === "Insert" && <InsertTab editor={editor} />}
      {editor && activeTab === "Layout" && <LayoutTab editor={editor} />}
      {activeTab === "View" && <ViewTab />}
    </div>
    {(edges.left || edges.right) && <div className="ribbon-scroll">
      <button type="button" aria-label="Scroll ribbon left" disabled={!edges.left} onClick={()=>scroll(-1)}><ChevronLeft size={16}/></button>
      <button type="button" aria-label="Scroll ribbon right" disabled={!edges.right} onClick={()=>scroll(1)}><ChevronRight size={16}/></button>
    </div>}
    <button type="button" className="aksara-pin" title={label} aria-label={label} aria-keyshortcuts="Control+F1"
      onMouseDown={e=>e.preventDefault()} onClick={toggle}>{mode==="pinned"?<ChevronUp size={16}/>:<Pin size={15}/>}</button>
    </div>
  );
}






