import { useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Mail, X } from "lucide-react";
import { partKey, useParts } from "../runningParts";
import { useWorkspace } from "../workspace";
import { paginate } from "../print";
import type { SavedPart } from "../documentFile";
import type { Source, Recipients } from "../merge/source";
import { generateLetters, mergeLetter, type Template } from "../merge/letters";
import { Tool, Menu } from "./dropdowns/Controls";
import { RibbonGroup } from "./RibbonGroup";

function errorText(e:unknown) {
  return e instanceof Error ? e.message : "Data tidak dapat dibaca.";
}

export function Mailings({editor}:{editor:Editor}) {
  const parts=useParts();
  const input=useRef<HTMLInputElement>(null);
  const [source,setSource]=useState<Source>();
  const [sheet,choose]=useState(0);
  const [data,setData]=useState<Recipients>();
  const [template,show]=useState<Template>();
  const [error,warn]=useState("");
  const [busy,setBusy]=useState(false);
  function select(book:Source,index:number) {
    choose(index);warn("");setData(undefined);
    try {setData(book.read(index));} catch(e) {warn(errorText(e));}
  }
  async function load(file:File) {
    setBusy(true);warn("");setData(undefined);setSource(undefined);
    try {
      if(file.size>10*1024*1024) throw Error("Ukuran maksimal 10 MB.");
      const {readSource}=await import("../merge/source");
      const book=readSource(file.name,new Uint8Array(await file.arrayBuffer()));
      setSource(book);select(book,0);
    } catch(e) {warn(errorText(e));}
    finally {setBusy(false);}
  }
  function preview() {
    if(!parts.body || !data) return;
    const copy={body:parts.body.getJSON(),header:parts.header.exportPart(),footer:parts.footer.exportPart()};
    try {mergeLetter(copy,data,0);warn("");show(copy);} catch(e) {warn(errorText(e));}
  }
  return <div className="doc-tools">
    <input hidden type="file" aria-label="Data penerima" ref={input} accept=".xlsx,.csv" onChange={e=>{
      const file=e.target.files?.[0];e.target.value="";
      if(file) void load(file);
    }}/>
    <RibbonGroup label="Excel / CSV">
      <Tool label="Select Recipients" disabled={busy} onClick={()=>input.current?.click()}>
        <FileSpreadsheet/>{busy?"Membaca…":"Select Recipients"}
      </Tool>
      {source && <>
        <select className="max-w-32 bg-white border text-xs p-1" aria-label="Lembar data" value={sheet}
          onChange={e=>select(source,Number(e.target.value))}>
          {source.sheets.map((name,i)=><option key={i} value={i}>{name}</option>)}
        </select>
        <Tool label="Hapus data penerima" onClick={()=>{setSource(undefined);setData(undefined);warn("");}}><X/></Tool>
      </>}
    </RibbonGroup>
    {data && <>
      <RibbonGroup label={data.rows.length+" penerima"}>
        <Menu label="Insert Merge Field" icon="Insert Merge Field">
          {data.headers.map(header=><button key={header} type="button" onClick={()=>{
            const {selection,tr}=editor.state;
            if(!selection.$from.parent.inlineContent || !selection.$from.sameParent(selection.$to) || !editor.isEditable)
              return warn("Pilih posisi di dalam satu paragraf.");
            editor.view.dispatch(tr.insertText("{{"+header+"}}").scrollIntoView());
            editor.commands.focus();warn("");
          }}>{header}</button>)}
        </Menu>
      </RibbonGroup>
      <RibbonGroup label="Finish & Merge">
        <Tool label="Preview Results" onClick={preview}><Mail/>Preview Results</Tool>
      </RibbonGroup>
    </>}
    {error ? <span role="alert" className="text-xs text-red-700 self-center max-w-80 max-h-16 overflow-auto">{error}</span> :
      !data && <span className="text-xs self-center">Pilih .xlsx atau .csv dengan nama kolom di baris pertama.</span>}
    {template && data && <MergePreview template={template} data={data} close={()=>show(undefined)}/>}
  </div>;
}

function MergePreview({template,data,close}:{template:Template;data:Recipients;close:()=>void}) {
  const {settings}=useWorkspace();
  const parts=useParts();
  const dialog=useRef<HTMLDialogElement>(null);
  const pages=useRef<HTMLDivElement>(null);
  const job=useRef<AbortController|null>(null);
  const [row,go]=useState(0);
  const [start,from]=useState(1),[end,to]=useState(data.rows.length);
  const [progress,setProgress]=useState("");
  const [message,report]=useState("");
  const [notice,notify]=useState("");
  const schema=parts.body!.schema,bandSchema=parts.header.editor?.schema;
  useLayoutEffect(()=>{
    const modal=dialog.current!;
    modal.showModal();
    return ()=>{job.current?.abort();modal.close();};
  },[]);
  useLayoutEffect(()=>{
    const root=pages.current!;
    let disposed=false;
    const letter=mergeLetter(template,data,row);
    const body={schema,state:{doc:schema.nodeFromJSON(letter.body)}};
    const band=(part:SavedPart)=>({content(n:number,starts=settings.sectionStarts) {
      const json=part.documents[partKey(settings,n,starts,part.independent)];
      return json ? bandSchema?.nodeFromJSON(json) : undefined;
    }});
    function draw() {
      const layout=paginate(root,settings,{body,header:band(letter.header),footer:band(letter.footer)});
      notify([letter.empty.length?"Nilai kosong: "+letter.empty.join(", "):"",
        layout.oversized?"Ada isi melebihi halaman.":""].filter(Boolean).join(" "));
    }
    root.scrollTop=0;
    draw();
    Promise.all([document.fonts.ready,...Array.from(root.querySelectorAll("img"),img=>img.decode().catch(()=>{}))])
      .then(()=>{if(!disposed) draw();});
    return ()=>{disposed=true;};
  },[template,data,row,settings,schema,bandSchema]);

  async function download(a:number,b:number) {
    if(job.current) return;
    const controller=new AbortController();
    job.current=controller;
    report("");
    const progress=(n:number)=>setProgress(n+" / "+(b-a+1));
    progress(0);
    try {
      const result=await generateLetters(template,data,settings,a-1,b-1,progress,controller.signal);
      if(controller.signal.aborted) return;
      const link=document.createElement("a");
      link.href=URL.createObjectURL(new Blob([result.bytes.slice()],{type:a===b?
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document":"application/zip"}));
      link.download=result.name;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      report(["Unduhan "+result.name+" diminta.",...result.warnings].join(" "));
    } catch(e) {report(controller.signal.aborted?"Dibatalkan.":errorText(e));}
    finally {job.current=null;setProgress("");}
  }
  return <dialog ref={dialog} className="merge-dialog" aria-label="Preview Results" onCancel={close}
    onKeyDown={event=>event.stopPropagation()}>
    <header>
      <strong>Pratinjau surat</strong>
      <button type="button" disabled={row===0} aria-label="Sebelumnya" onClick={()=>go(row-1)}><ChevronLeft/></button>
      <span>{row+1} / {data.rows.length}</span>
      <button type="button" disabled={row+1>=data.rows.length} aria-label="Berikutnya" onClick={()=>go(row+1)}><ChevronRight/></button>
      <select aria-label="Penerima" value={row} onChange={e=>go(Number(e.target.value))}>
        {data.rows.map((record,i)=><option key={i} value={i}>{i+1}. {record[0]}</option>)}
      </select>
      <button type="button" className="ml-auto" aria-label="Tutup pratinjau" onClick={close}><X/></button>
    </header>
    {notice && <p className="bg-amber-100 text-amber-900 px-4 py-1">{notice}</p>}
    <div className="print-pages" ref={pages}/>
    <footer>
      <button type="button" disabled={!!progress} onClick={()=>download(row+1,row+1)}>Unduh DOCX ini</button>
      <label>Dari <input type="number" min={1} max={data.rows.length} value={start||""} disabled={!!progress}
        onChange={e=>from(Number(e.target.value))}/></label>
      <label>Sampai <input type="number" min={1} max={data.rows.length} value={end||""} disabled={!!progress}
        onChange={e=>to(Number(e.target.value))}/></label>
      {progress ? <button type="button" onClick={()=>job.current?.abort()}>Batalkan ({progress})</button> :
        <button type="button" className="merge-download" disabled={start<1 || end<start || end>data.rows.length}
          onClick={()=>download(start,end)}>Unduh {end===start?"DOCX":"ZIP"}</button>}
    </footer>
    {message && <p role="status" className="px-4 pb-2">{message}</p>}
  </dialog>;
}
