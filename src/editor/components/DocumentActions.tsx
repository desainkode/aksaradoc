import {useControls} from "../control";
import {serialize} from "../fidelity";
import { createContext, lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { dimensions, useWorkspace } from "../workspace";
import { useParts } from "../runningParts";
import { paginate, printStyle } from "../print";
import type { AksaraDocProps } from "../AksaraDoc";
import { Dialog } from "./Dialog";
import { blankDocument, readDocument, snapshot, type OpenDocument } from "../documentFile";
import { useDrafts } from "../useDrafts";
import type { Draft } from "../drafts";

const TemplateGallery=lazy(()=>import("./TemplateGallery"));
const Actions=createContext<{save:()=>void;share:()=>void;preview:(pdf?:boolean)=>void;create:()=>void;open:()=>void;templates:()=>void;
  recover:()=>void;drafts?:ReturnType<typeof useDrafts>;word:()=>void;busy:boolean}>(null!);
export const useActions=()=>useContext(Actions);

export function DocumentActions({children,onSave,id,replace,autoSaveKey,offerRecovery,className,style}:{
  className?:string;style?:React.CSSProperties;
  children:ReactNode;onSave?:AksaraDocProps["onSave"];id:string;
  replace:(doc:OpenDocument)=>void;autoSaveKey?:string;offerRecovery:boolean;
}) {
  const controls=useControls();
  const parts=useParts();
  const {settings:s,readOnly}=useWorkspace();
  const [mode,setMode]=useState<"print"|"pdf"|null>(null);
  const [status,message]=useState("");
  const [progress,setProgress]=useState("");
  const title=s.title.trim()||"Document1";
  const root=useRef<HTMLDivElement>(null);
  const picker=useRef<HTMLInputElement>(null);
  const drafts=useDrafts(autoSaveKey,offerRecovery);
  const request=useRef(0);
  const [modal,show]=useState<
    {kind:"replace";action:string;file:OpenDocument;failed?:boolean;warnings?:string[];template?:boolean} | {kind:"recover"} | {kind:"templates"} |
    {kind:"delete";draft:Draft} | {kind:"error";reason:string} | {kind:"share";file:File} | null
  >(null);
  function close(){show(null);}
  function fail(reason:string){show({kind:"error",reason});}
  function create(){
    request.current++;
    show({kind:"replace",action:"Create",file:blankDocument()});
  }
  function templates(){
    request.current++;
    show({kind:"templates"});
  }
  function open(){if(!progress && !readOnly) picker.current?.click();}
  function prepare(name:string,text:string,action:string) {
    if(!parts.body || !parts.header.editor) return;
    const file=readDocument(name,text,parts.body.schema,parts.header.editor.schema);
    show({kind:"replace",action,file});
  }
  async function load(file:File) {
    const token=++request.current;
    const isWord=/\.docx$/i.test(file.name);
    if(isWord&&controls?.options.features?.importDocx===false)return fail("DOCX import disabled");
    try {
      if(isWord) {
        if(!parts.body || !parts.header.editor) return;
        if(file.size>32*1024*1024) return fail("Word documents must be 32 MB or smaller.");
        setProgress("Opening Word document…");
        const [{openWord},data]=await Promise.all([import("../word/importDocx"),file.arrayBuffer()]);
        if(token!==request.current)return;
        const result=await openWord(file.name,data,parts.body.schema,parts.header.editor.schema);
        if(token===request.current) show({kind:"replace",action:"Open",...result});
        return;
      }
      const text=await file.text();
      if(token===request.current) prepare(file.name,text,"Open");
    } catch {
      if(token===request.current) fail("Cannot open “"+file.name+"”. "+(isWord?
        "Use a valid, unencrypted .docx within the size limits.":"Choose an AksaraDoc JSON, HTML or Word (.docx) document."));
    } finally {setProgress("");}
  }
  function recover() {
    request.current++;
    try {
      if(!drafts.refresh()) throw new Error();
      drafts.dismiss();
      show({kind:"recover"});
    } catch {fail("Local storage is unavailable in this browser.");}
  }
  function save() {
    if(!parts.body) return;
    drafts.flush();
    const doc=snapshot(s,parts);
    if(onSave) {onSave({html:serialize(parts.body.state.doc),json:doc});return;}
    download(new Blob([JSON.stringify(doc)],{type:"application/json"}),"json");
    controls?.api.markAsSaved();
    message("JSON download requested");
  }
  async function share(){
    if(!parts.body) return;
    const file=new File([JSON.stringify(snapshot(s,parts))],title.replace(/[\\/:*?"<>|]/g,"-")+".json",{type:"application/json"});
    const data={title,files:[file]};
    try {
      if(navigator.share && navigator.canShare?.(data)){
        await navigator.share(data);
        return;
      }
    }catch(error){
      if((error as Error).name==="AbortError") return;
    }
    show({kind:"share",file});
  }
  function download(file:Blob,extension:string) {
    const a=document.createElement("a");
    a.href=URL.createObjectURL(file);
    a.download=title.replace(/[\\/:*?"<>|]/g,"-")+"."+extension;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  async function word() {
    if(progress || !parts.body) return;
    setProgress("Creating Word document…");
    const doc=snapshot(s,parts);
    try {
      const {exportDocx}=await import("../word/exportDocx");
      const {data,warnings}=await exportDocx(doc,s,doc.runningParts.header,doc.runningParts.footer);
      if(!root.current) return;
      download(new Blob([data],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),"docx");
      message(["Word download requested.",...warnings].join(" "));
    } catch {fail("Could not create a Word document. Save a JSON copy and check inserted content.");}
    finally {setProgress("");}
  }
  useEffect(()=>{
    if(!status) return;
    const timer=setTimeout(()=>message(""),status.length>40?9000:2400);
    return ()=>clearTimeout(timer);
  },[status]);
  function preview(pdf=false) { if(parts.body) setMode(pdf?"pdf":"print"); }

  // Browser menu printing bypasses the editor shortcut. Prepare a synchronous snapshot.
  useEffect(()=>{
    let host:HTMLElement|undefined;
    function before() {
      if(!parts.body || mode || document.querySelector(".aksara-print-root")) return;
      if(!root.current?.contains(document.activeElement) && (document.activeElement!==document.body ||
        document.querySelectorAll(".aksara-instance").length!==1)) return;
      host=document.createElement("div");
      host.className="aksaradoc-root aksara-print-root";
      host.style.cssText="position:fixed;left:-100000px;top:0";
      document.body.append(host);
      const style=document.createElement("style");
      style.textContent=printStyle(s);
      const pages=document.createElement("div");
      pages.className="print-pages";
      host.append(style,pages);
      paginate(pages,s,parts);
    }
    function after(){host?.remove();host=undefined;}
    window.addEventListener("beforeprint",before);
    window.addEventListener("afterprint",after);
    return ()=>{after();window.removeEventListener("beforeprint",before);window.removeEventListener("afterprint",after);};
  },[parts,s,mode]);
  return <Actions.Provider value={{save,share,preview,open,create,templates,recover,word,busy:!!progress || !parts.body || !parts.header.editor,drafts:autoSaveKey?drafts:undefined}}>
    <div className={["aksaradoc-root","aksara-instance","w-full","h-full","min-h-[600px]","flex","flex-col","overflow-hidden","relative",className].filter(Boolean).join(" ")}
      style={style} ref={root} onKeyDownCapture={e=>{
      if(!(e.metaKey||e.ctrlKey) || e.altKey || mode || modal || (e.target as HTMLElement).closest("dialog")) return;
      const key=e.key.toLowerCase();
      if(key==="s" || key==="p" || key==="o") {
        e.preventDefault();
        if(controls?.options.features?.[key==="s"?"save":key==="o"?"openDocument":"print"]===false)return;
        if(key==="s") save(); else if(key==="o") open(); else preview();
      }
    }}>
      {children}
      {modal?.kind==="share" && <Dialog title="Share document" close={close} action="Download JSON"
        submit={()=>{download(modal.file,"json");close();}}>
        <p>File sharing is unavailable here. Download a copy of “{title}” to share it with another AksaraDoc user.</p>
      </Dialog>}
      <input ref={picker} type="file" hidden accept=".json,.html,.htm,.docx" aria-label="Open document file"
        onChange={e=>{
          const file=e.target.files?.[0];
          e.target.value="";
          if(file) void load(file);
        }}/>
      {drafts.available && !modal && !status && <div className="save-message draft-notice">
        <button type="button" onClick={recover}>Recover previous draft…</button>
        <button type="button" aria-label="Dismiss recovery notice" onClick={drafts.dismiss}><X size={15}/></button>
      </div>}
      {modal?.kind==="templates" && parts.body && parts.header.editor &&
        <Suspense fallback={<div role="status" className="save-message">Memuat templat…</div>}>
          <TemplateGallery schema={parts.body.schema} bandSchema={parts.header.editor.schema} close={close}
            choose={file=>show({kind:"replace",action:"Create",file,template:true})}/>
        </Suspense>}
      {modal?.kind==="replace" && <Dialog title={modal.action==="Create"?"New document":modal.action+" document"}
        action={modal.failed?"Discard changes":modal.action} close={close} submit={()=>{
          if(drafts.flush()===false && !modal.failed) return show({...modal,failed:true});
          if(controls?.locked(modal.file))return fail("Protected content");
          replace(modal.file);
        }}>
        <p className="break-words">Replace “{title}” with {modal.action==="Create" && !modal.template?"a blank document":"“"+modal.file.title+"”"}?</p>
        {modal.warnings?.map(w=><p key={w} role="alert">{w}</p>)}
        {modal.failed?<p role="alert">AutoSave failed. Cancel and save a JSON copy to keep your changes.</p>
          :<p>Unsaved changes will be lost. Cancel to save a copy first.</p>}
      </Dialog>}
      {modal?.kind==="recover" && <Dialog title="Recover document" action="Close" close={close} submit={close}>
        <p>Previous drafts saved in this browser</p>
        {!drafts.drafts.length && <p>No previous drafts found.</p>}
        <div className="draft-list">{drafts.drafts.map(draft=><div key={draft.key}>
          <button type="button" disabled={!draft.time} onClick={()=>{
            try {prepare("draft.json",drafts.load(draft.key),"Recover");}
            catch {fail("This draft is unavailable or cannot be read.");}
          }}><strong>{draft.title}</strong>{!!draft.time && <small>{new Date(draft.time).toLocaleString()}</small>}</button>
          <button type="button" aria-label={"Delete draft "+draft.title} onClick={()=>show({kind:"delete",draft})}>Delete</button>
        </div>)}</div>
      </Dialog>}
      {modal?.kind==="delete" && <Dialog title="Delete draft" action="Delete" close={recover} submit={()=>{
        try {drafts.remove(modal.draft.key);recover();} catch {fail("Could not delete this draft.");}
      }}>
        <p className="break-words">Permanently delete “{modal.draft.title}” from this browser?</p>
      </Dialog>}
      {modal?.kind==="error" && <Dialog title="Document error" action="OK" close={close} submit={close}>
        <p role="alert" className="break-words">{modal.reason} Your current document is unchanged.</p>
      </Dialog>}
      {(progress || status) && <div role="status" className="save-message">{progress || status}</div>}
    </div>
    {mode && <PrintPreview id={id} pdf={mode==="pdf"} close={()=>setMode(null)}/>}
  </Actions.Provider>;
}

function PrintPreview({pdf,close,id}:{pdf:boolean;close:()=>void;id:string}) {
  const parts=useParts();
  const {settings:s}=useWorkspace();
  const pages=useRef<HTMLDivElement>(null);
  const dismiss=useRef<HTMLButtonElement>(null);
  const [result,setResult]=useState({pages:0,oversized:false});
  const [ready,setReady]=useState(false);
  const {width,height}=dimensions(s);
  useLayoutEffect(()=>{
    const previous=document.activeElement;
    dismiss.current?.focus();
    const container=pages.current!;
    let cancelled=false;
    const start=paginate(container,s,parts);
    setResult(start);
    const images=Array.from(container.querySelectorAll("img"),img=>img.decode().catch(()=>undefined));
    Promise.all([document.fonts.ready,...images]).then(()=>{
      if(cancelled) return;
      setResult(paginate(container,s,parts));
      setReady(true);
    });
    return ()=>{cancelled=true;if(previous instanceof HTMLElement) previous.focus({preventScroll:true});};
  },[s,parts]);
  useEffect(()=>{
    const previous=document.title;
    document.title=s.title.trim()||"Document1";
    return ()=>{document.title=previous;};
  },[s.title]);
  return createPortal(<div role="dialog" aria-modal="true" aria-label="Print preview"
    className="aksaradoc-root aksara-print-root" style={{"--outline-dashed":"url(#"+id+"dashed)",
      "--outline-dotted":"url(#"+id+"dotted)"} as React.CSSProperties}
    onKeyDown={e=>{
      if(e.key==="Escape") close();
      if(e.key==="Tab") {
        const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button:enabled"));
        const index=buttons.indexOf(document.activeElement as HTMLElement);
        e.preventDefault();buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    }}>
    <style>{printStyle(s)}</style>
    <div className="print-controls">
      <button type="button" ref={dismiss} onClick={close} aria-label="Close preview"><X size={18}/>Back</button>
      <strong>Print preview</strong>
      <span>{result.pages} {result.pages===1?"page":"pages"} · {s.paper} · {width} × {height} cm</span>
      {pdf && <span>Select “Save as PDF” in the print dialog.</span>}
      {result.oversized && <span role="alert">Content exceeds the page. Reduce its size before printing.</span>}
      <button type="button" disabled={!ready} onClick={()=>window.print()}><Printer size={16}/>{pdf?"Print / Save as PDF":"Print"}</button>
    </div>
    <div className="print-pages" ref={pages}/>
  </div>,document.body);
}
