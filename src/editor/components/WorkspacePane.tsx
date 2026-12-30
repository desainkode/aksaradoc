import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditorState, type Editor } from "@tiptap/react";
import { X } from "lucide-react";
import { useWorkspace } from "../workspace";
import { DOMSerializer } from "@tiptap/pm/model";
import { goToHeading, outline, renderContents } from "../contents";
import { collectNotes } from "../notes";

export function Pane({ editor }: {editor:Editor}) {
  const { settings:s, update }=useWorkspace();
  const [query,search]=useState("");
  const [limit,setLimit]=useState(6);
  const [onlyTitles,setOnlyTitles]=useState(true);
  const doc=useEditorState({editor,selector:({editor})=>editor.state.doc});
  const cursor=useEditorState({editor,selector:({editor})=>editor.state.selection.from});
  const headings=s.pane==="headings" && (onlyTitles || !query);
  const titles=headings ? outline(doc,limit) : [];
  const active=titles.filter(item=>item.pos<cursor).at(-1)?.pos;
  const entries=titles.filter(item=>item.label.toLowerCase().includes(query.toLowerCase()));
  if(!headings) doc.descendants((node,pos)=>{
    if(s.pane==="objects" ? ["picture","shape"].includes(node.type.name) : node.isTextblock) {
      const label=String(node.attrs.alt||node.attrs.text||node.attrs.kind||node.textContent||"Picture");
      if(label.toLowerCase().includes(query.toLowerCase())) entries.push({label,pos,depth:node.attrs.level||1});
    }
  });
  return <aside className="w-52 max-w-[36vw] shrink-0 overflow-auto border-r p-3 text-xs">
    <div className="flex justify-between font-semibold mb-3">{s.pane==="objects"?"Selection Pane":"Navigation"}
      <button type="button" aria-label="Close pane" onClick={()=>update({pane:""})}><X size={15}/></button></div>
    {s.pane==="headings" && <>
      <select aria-label="Heading depth" className="border w-full p-1 mb-2" value={limit} onChange={e=>setLimit(Number(e.target.value))}>
        {[1,2,3,4,5,6].map(i=><option key={i} value={i}>{i===1?"Heading 1":"Heading 1–"+i}</option>)}
      </select>
      <label className="flex gap-2 mb-2"><input type="checkbox" checked={onlyTitles} onChange={()=>setOnlyTitles(!onlyTitles)}/>Cari hanya judul</label>
    </>}
    <input type="search" aria-label="Search navigation" className="border w-full p-1 mb-2" placeholder="Search" value={query} onChange={e=>search(e.target.value)}/>
    {!entries.length && <p>{s.pane==="objects"?"No pictures or shapes.":"Add headings or search for text."}</p>}
    {entries.map(({label,pos,depth})=><button type="button" title={label} aria-current={pos===active?"location":undefined}
      className={"block hover:bg-blue-50 text-left truncate w-full p-1 "+(pos===active?"bg-blue-100 text-primary font-semibold":"")} key={pos}
      style={{paddingLeft:depth*10}} onClick={()=>{
        if(headings) return goToHeading(editor,pos);
        const chain=editor.chain().focus();
        if(s.pane==="objects") chain.setNodeSelection(pos); else chain.setTextSelection(pos+1);
        chain.scrollIntoView().run();

        const target=editor.view.nodeDOM(pos);
        if(target instanceof HTMLElement) target.scrollIntoView({block:"center",inline:"nearest"});
      }}>{label}</button>)}
  </aside>;
}

export function Preview({editor}:{editor:Editor}) {
  const {settings:s, update}=useWorkspace();
  const [popup,setPopup]=useState<Window|null>(null);
  const panel=useRef<HTMLDivElement>(null);
  const content=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(s.split!=="window") return;
    const win=window.open("","_blank","popup,width=800,height=800");
    if(!win) { update({split:"columns"}); return; }
    win.document.title=s.title+" — Preview";
    win.document.body.className="aksaradoc-root";
    for(const style of document.querySelectorAll('style, link[rel="stylesheet"]')) win.document.head.appendChild(style.cloneNode(true));
    const close=()=>update({split:""});
    win.addEventListener("pagehide",close); setPopup(win);
    return ()=>{win.removeEventListener("pagehide",close);win.close();setPopup(null);};
  },[s.split]);
  useEffect(()=>{
    const root=content.current;
    if(!root) return;
    function render() {
      const clone=editor.view.dom.cloneNode(false) as HTMLElement;
      clone.append(DOMSerializer.fromSchema(editor.schema).serializeFragment(editor.state.doc.content));
      renderContents(clone,editor.state.doc);
      const refs=collectNotes(editor.state.doc);
      clone.querySelectorAll<HTMLElement>("[data-note-kind]").forEach((el,i)=>el.dataset.label=refs[i].label);
      clone.removeAttribute("role"); clone.removeAttribute("aria-label"); clone.contentEditable="false";
      clone.querySelectorAll("[id]").forEach(el=>{if(!el.closest("svg")) el.removeAttribute("id");});
      root!.replaceChildren(clone);
    }
    // Coalesce bursts of typing instead of serializing a second copy of a
    // long document on each keystroke. The editable view remains synchronous.
    let pending:number|undefined;
    function schedule() {
      if(pending!==undefined) return;
      pending=window.setTimeout(()=>{
        pending=undefined;
        if(!editor.isDestroyed) render();
      },editor.state.doc.content.size>50000 ? 160 : 16);
    }
    render();editor.on("update",schedule);
    return ()=>{window.clearTimeout(pending);editor.off("update",schedule);};
  },[editor,popup,s.split]);
  useEffect(()=>{
    const main=editor.view.dom.closest(".aksara-workspace"), other=panel.current;
    if(!s.sync||!main||!other) return;
    function sync(from:Element,to:Element) {
      const max=from.scrollHeight-from.clientHeight;
      if(max<=0) return;
      const target=from.scrollTop/max*(to.scrollHeight-to.clientHeight);
      if(Math.abs(to.scrollTop-target)>1) to.scrollTop=target;
    }
    const forward=()=>sync(main,other),back=()=>sync(other,main);
    forward();main.addEventListener("scroll",forward);other.addEventListener("scroll",back);
    return ()=>{main.removeEventListener("scroll",forward);other.removeEventListener("scroll",back);};
  },[s.sync,popup,editor,s.split]);
  const preview=<div ref={panel} className="overflow-auto bg-white min-h-0 min-w-0 flex-1 border" style={{height:popup?"100vh":undefined}}>
    <div className="sticky top-0 z-10 px-3 py-1 bg-slate-100 text-xs flex justify-between">{s.title} · Preview
      <button type="button" aria-label="Close preview" onClick={()=>update({split:""})}><X size={16}/></button>
    </div><div ref={content} className="p-6"/>
  </div>;
  return popup?createPortal(preview,popup.document.body):preview;
}



