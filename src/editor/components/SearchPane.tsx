import { useLayoutEffect, useRef, useState } from "react";
import { type Editor, useEditorState } from "@tiptap/react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { configureSearch, navigate, replaceText, searchKey } from "../search";
import { useWorkspace } from "../workspace";

export function SearchPane({editor}:{editor:Editor}) {
  const {settings,update,readOnly}=useWorkspace();
  const replacing=settings.pane==="replace";
  const input=useRef<HTMLInputElement>(null);
  const [value,setValue]=useState("");
  const [last,setLast]=useState<{count:number;doc:typeof editor.state.doc}>();
  const result=useEditorState({editor,selector:({editor})=>searchKey.getState(editor.state)!,equalityFn:Object.is});
  const message=last && last.doc===editor.state.doc ? last.count+" diganti." : "";
  const selected=useEditorState({editor,selector:({editor})=>!editor.state.selection.empty});
  const {query,hits,index,scope,matchCase,whole}=result;
  const locked=readOnly || settings.mode==="Read Mode" || !hits.length;
  useLayoutEffect(()=>()=>{
    if(!editor.isDestroyed) editor.view.dispatch(editor.state.tr.setMeta(searchKey,{clear:true}).setMeta("addToHistory",false));
  },[editor]);
  useLayoutEffect(()=>{
    input.current?.focus();
    input.current?.select();
  },[editor,replacing]);
  function configure(options:Parameters<typeof configureSearch>[1]) {
    setLast(undefined);
    editor.view.dispatch(configureSearch(editor.state,options));
    reveal();
  }
  function reveal() {
    editor.view.dom.querySelector(".search-current")?.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  function go(delta:number) {
    const tr=navigate(editor.state,delta);
    if(tr) editor.view.dispatch(tr);
    setLast(undefined);
    reveal();
  }
  function replace(all:boolean) {
    if(locked || !editor.isEditable) return;
    const tr=replaceText(editor.state,value,all);
    if(!tr) return;
    editor.view.dispatch(tr);
    setLast({count:all ? hits.length : 1,doc:editor.state.doc});
    reveal();
  }
  function close() {
    update({pane:""});
    editor.commands.focus(undefined,{scrollIntoView:false});
  }
  return <aside data-search-pane aria-label="Find and Replace" className="w-64 max-w-[44vw] shrink-0 overflow-auto border-r p-3 text-xs space-y-3"
    onKeyDown={e=>{
      if(e.nativeEvent.isComposing) return;
      if(e.key==="Escape") { e.preventDefault(); close(); }
      if(e.key==="Enter" && e.target===input.current) { e.preventDefault(); go(e.shiftKey?-1:1); }
    }}>
    <div className="flex items-center gap-3 font-semibold">
      <button type="button" aria-pressed={!replacing} className={!replacing?"text-primary underline":""} onClick={()=>update({pane:"find"})}>Find</button>
      <button type="button" aria-pressed={replacing} className={replacing?"text-primary underline":""} onClick={()=>update({pane:"replace"})}>Replace</button>
      <button type="button" className="ml-auto" aria-label="Close search" onClick={close}><X size={16}/></button>
    </div>
    <input type="text" ref={input} aria-label="Find" placeholder="Cari teks" className="border rounded p-2 w-full" value={query}
      onChange={e=>configure({query:e.target.value})}/>
    <div className="flex items-center gap-2">
      <span className="mr-auto" role="status">{message} {query && (hits.length ? (index+1)+" / "+hits.length : "Tidak ada hasil")}</span>
      <button type="button" disabled={!hits.length} aria-label="Find Previous" title="Shift+Enter" onClick={()=>go(-1)}><ChevronUp size={18}/></button>
      <button type="button" disabled={!hits.length} aria-label="Find Next" title="Enter" onClick={()=>go(1)}><ChevronDown size={18}/></button>
    </div>
    <label className="flex gap-2"><input type="checkbox" checked={matchCase} onChange={()=>configure({matchCase:!matchCase})}/>Match case</label>
    <label className="flex gap-2"><input type="checkbox" checked={whole} onChange={()=>configure({whole:!whole})}/>Whole words only</label>
    <label className="flex gap-2"><input type="checkbox" disabled={!selected && !scope} checked={!!scope}
      onChange={()=>{
        const {from,to}=editor.state.selection;
        configure({scope:scope?null:{from,to}});
      }}/>In selection</label>
    {replacing && <>
      <input type="text" aria-label="Replace with" placeholder="Ganti dengan" value={value} className="border rounded p-2 w-full"
        onChange={e=>{setValue(e.target.value);setLast(undefined);}}/>
      <div className="flex gap-2 flex-wrap">
        <button type="button" disabled={locked} className="rounded border px-2 py-1 disabled:opacity-50" onClick={()=>replace(false)}>Replace</button>
        <button type="button" disabled={locked} className="rounded bg-primary text-white px-2 py-1 disabled:opacity-50" onClick={()=>replace(true)}>Replace All</button>
      </div>
      {!value && <p>Kosongkan pengganti untuk menghapus teks yang ditemukan.</p>}
    </>}
  </aside>;
}
