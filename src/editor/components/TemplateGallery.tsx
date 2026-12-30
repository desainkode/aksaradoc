import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Award, BriefcaseBusiness, ClipboardList, FileText, Mail, MailPlus, NotebookText, ReceiptText, ScrollText, X } from "lucide-react";
import type { Schema } from "@tiptap/pm/model";
import { readDocument, type OpenDocument, type SavedPart } from "../documentFile";
import { defaults, dimensions } from "../workspace";
import { partKey } from "../runningParts";
import { paginate } from "../print";
import { templates, buildTemplate } from "../templates";

const icons:Record<string,typeof Mail>={
  "surat-resmi":Mail,undangan:MailPlus,cv:BriefcaseBusiness,lamaran:FileText,notulen:ClipboardList,
  invoice:ReceiptText,proposal:ScrollText,laporan:NotebookText,sertifikat:Award,
};
const categories=[...new Set(templates.map(t=>t.category))];

export default function TemplateGallery({schema,bandSchema,close,choose}:{
  schema:Schema;bandSchema:Schema;close:()=>void;choose:(file:OpenDocument)=>void;
}) {
  const modal=useRef<HTMLDialogElement>(null);
  const paper=useRef<HTMLDivElement>(null);
  const [query,search]=useState("");
  const [category,filter]=useState("");
  const [id,select]=useState(templates[0].id);
  const [answers,setAnswers]=useState<Record<string,Record<string,string>>>({});
  const [summary,setSummary]=useState("");
  const matches=templates.filter(item=>(!category || category===item.category) &&
    [item.title,item.description,item.id].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const active=matches.find(t=>t.id===id)??matches[0];
  const values=answers[active?.id];
  const documentInfo=useMemo(()=>{
    if(!active) return null;
    const {file,fields}=buildTemplate(active,values);
    return {fields,file:readDocument(active.id+".json",JSON.stringify(file),schema,bandSchema)};
  },[active,values,schema,bandSchema]);

  useLayoutEffect(()=>{
    const el=modal.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    if(paper.current) paper.current.parentElement!.scrollTop=0;
  },[active]);
  useLayoutEffect(()=>{
    const root=paper.current;
    if(!root || !documentInfo) return;
    const file=documentInfo.file;
    const settings={...defaults,...file.settings};
    const body={schema,state:{doc:schema.nodeFromJSON(file.body)}};
    const band=(part?:SavedPart)=>({content(n:number,starts=settings.sectionStarts){
      if(!part) return;
      const json=part.documents[partKey(settings,n,starts,part.independent)];
      return json ? bandSchema.nodeFromJSON(json) : undefined;
    }});
    const box=root.parentElement!;
    const {width}=dimensions(settings);
    function resize() {
      root!.style.zoom=String(Math.min(1,Math.max(.1,(box.clientWidth-36)/(width*96/2.54))));
    }
    function render() {
      const result=paginate(root!,settings,{body,header:band(file.header),footer:band(file.footer)});
      setSummary("A4 · "+(settings.landscape?"Mendatar":"Tegak")+" · "+result.pages+" halaman"+
        (result.oversized?" · Isi melebihi halaman":""));
    }
    render();
    resize();
    const observer=new ResizeObserver(resize);
    observer.observe(box);
    let disposed=false;
    document.fonts.ready.then(()=>{if(!disposed) render();});
    return ()=>{disposed=true;observer.disconnect();};
  },[documentInfo,schema,bandSchema]);

  return <dialog ref={modal} aria-label="Galeri templat" className="template-gallery" onCancel={close}>
    <header><strong>Galeri templat</strong>
      <button type="button" aria-label="Tutup galeri" onClick={close}><X size={19}/></button>
    </header>
    <div className="template-grid">
      <nav aria-label="Pilihan templat">
        <input type="search" aria-label="Cari templat" placeholder="Cari templat" value={query} onChange={e=>search(e.target.value)}/>
        <select aria-label="Kategori" value={category} onChange={e=>filter(e.target.value)}>
          <option value="">Semua kategori</option>
          {categories.map(name=><option key={name}>{name}</option>)}
        </select>
        {matches.map(item=>{
          const Icon=icons[item.id]??FileText;
          return <button type="button" key={item.id} aria-pressed={active===item} onClick={()=>select(item.id)}>
            <Icon color={item.color} size={20}/><span>{item.title}</span>
          </button>;
        })}
        {!active && <button type="button" onClick={()=>{search("");filter("");}}>Hapus filter</button>}
      </nav>
      {active && documentInfo ? <>
        <div className="template-preview" aria-label="Pratinjau templat"><div ref={paper}/></div>
        <section key={active.id}>
          <h2>{active.title}</h2>
          <p>{active.description}</p>
          <p>Isian opsional. Bagian yang kosong bisa dilengkapi di editor.</p>
          {documentInfo.fields.map(field=><label key={field}>{field}
            <input value={values?.[field]??""} onChange={event=>{
              const value=event.target.value;
              setAnswers(old=>({...old,[active.id]:{...old[active.id],[field]:value}}));
            }}/>
          </label>)}
        </section>
      </> : <p role="status" className="p-5">Tidak ada templat yang cocok.</p>}
    </div>
    <footer><span>{active && summary}</span>
      <button type="button" onClick={close}>Batal</button>
      <button className="template-use" type="button" disabled={!documentInfo}
        onClick={()=>documentInfo && choose(documentInfo.file)}>Gunakan templat</button>
    </footer>
  </dialog>;
}
