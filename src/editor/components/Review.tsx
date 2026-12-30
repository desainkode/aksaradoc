import {NoteTools} from "./Notes";
import {contentsPosition,setContents} from "../contents";
import {ListTree} from "lucide-react";
import {Menu} from "./dropdowns/Controls";
import { useEditorState, type Editor } from "@tiptap/react";
import { Check, FilePenLine, ListChecks, X } from "lucide-react";
import { useWorkspace } from "../workspace";
import { useParts } from "../runningParts";
import { decide, reviewKey, toggleTracking } from "../review";
import { RibbonGroup } from "./RibbonGroup";
import { Selection, TextSelection } from "@tiptap/pm/state";
import type { Node as DocNode } from "@tiptap/pm/model";

function describeLeaf(node:DocNode) {
  if(node.type.name!=="noteReference") return "[objek]";
  return "["+(node.attrs.kind==="footnote"?"Catatan kaki":"Catatan akhir")+" · "+node.attrs.text+"]";
}
import { Tool } from "./dropdowns/Controls";

function useReview(editor:Editor) {
  return useEditorState({editor,selector:({editor})=>reviewKey.getState(editor.state)!,equalityFn:Object.is});
}

export function ReviewTab({editor}:{editor:Editor}) {
  const {settings,update}=useWorkspace();
  const {base,changes}=useReview(editor);
  const {editing}=useParts();
  const pending=changes.length>0;
  const locked=editing!=="body";
  const show=()=>update({pane:"review"});
  return <>
    {editing==="body" && <RibbonGroup label="Daftar Isi">
      <Menu label="Table of Contents" icon={<ListTree/>}>
        {[1,2,3,4,5,6].map(level=><button key={level} type="button" onClick={()=>{
          setContents(editor,level);
          update({pane:"headings"});
        }}>{level===1?"Heading 1":"Heading 1–"+level}</button>)}
        <button type="button" disabled={contentsPosition(editor.state.doc)<0} onClick={()=>setContents(editor,null)}>Hapus daftar isi</button>
      </Menu>
    </RibbonGroup>}
    {editing==="body" && <RibbonGroup label="Notes"><NoteTools editor={editor}/></RibbonGroup>}
    <RibbonGroup label="Tracking">
      <Tool label="Track Changes" active={!!base} disabled={locked} onClick={()=>{
        const tr=toggleTracking(editor.state);
        if(tr) editor.view.dispatch(tr);
        show();
      }}><FilePenLine/>Track Changes {base?"· On":""}</Tool>
      <Tool label="Review Pane" active={settings.pane==="review"} onClick={()=>update({pane:settings.pane==="review"?"":"review"})}>
        <ListChecks/>Review ({changes.length})
      </Tool>
    </RibbonGroup>
    <RibbonGroup label="Finish tracking">
      <Tool label="Accept All" disabled={!pending || locked} onClick={()=>{
        const tr=decide(editor.state,true);
        if(tr) editor.view.dispatch(tr);
      }}><Check/>Accept All</Tool>
      <Tool label="Reject All" disabled={!pending || locked} onClick={()=>{
        const tr=decide(editor.state,false);
        if(tr) editor.view.dispatch(tr);
      }}><X/>Reject All</Tool>
    </RibbonGroup>
    <RibbonGroup label="Proofing">
      <Tool label="Ejaan" onClick={()=>update({pane:"spelling"})}>Ejaan</Tool>
    </RibbonGroup>
  </>;
}

export function ReviewPane({editor}:{editor:Editor}) {
  const {settings,update,readOnly}=useWorkspace();
  const {editing}=useParts();
  const {base,changes}=useReview(editor);
  const doc=useEditorState({editor,selector:({editor})=>editor.state.doc,equalityFn:Object.is});
  const locked=readOnly || editing!=="body" || settings.mode==="Read Mode";
  const notes:{from:number;to:number;title:string}[]=[];
  doc.descendants((node,pos)=>{
    const title=node.marks.find(m=>m.type.name==="comment")?.attrs.title;
    if(!title) return;
    const last=notes.at(-1);
    if(last && last.to===pos && last.title===title) last.to+=node.nodeSize;
    else notes.push({from:pos,to:pos+node.nodeSize,title});
  });
  function jump(from:number,to:number) {
    const start=doc.resolve(from);
    const selection=start.parent.inlineContent ? TextSelection.create(doc,from,to) : Selection.near(start);
    editor.view.dispatch(editor.state.tr.setSelection(selection).scrollIntoView());
    editor.view.focus();
  }
  return <aside aria-label="Review" className="w-72 max-w-[44vw] shrink-0 overflow-auto border-r p-3 text-xs space-y-3">
    <div className="flex items-center justify-between font-semibold">Review · {changes.length} revisi
      <button type="button" aria-label="Close review" onClick={()=>update({pane:""})}><X size={16}/></button>
    </div>
    <p>{locked ? "Aktifkan penyuntingan isi dokumen untuk meninjau revisi." :
      !base ? "Aktifkan Track Changes di tab Review untuk melacak isi dokumen." :
      changes.length ? "Untuk berhenti, selesaikan revisi satu per satu atau gunakan Accept All atau Reject All." :
      "Pelacakan aktif. Belum ada revisi. Klik Track Changes untuk berhenti."}</p>
    {base && <p className="text-slate-600">JSON menyimpan versi awal, termasuk teks yang dihapus. DOCX dan cetak memakai versi terbaru.</p>}
    {base && changes.map((change,i)=>{
      const {fromA,toA,fromB,toB,block}=change;
      const before=base.textBetween(fromA,toA," · ",describeLeaf);
      const after=doc.textBetween(fromB,toB," · ",describeLeaf);
      const label=block?"Blok dokumen":fromA===toA?"Penambahan":fromB===toB?"Penghapusan":before===after?"Format / komentar":"Penggantian";
      function resolve(accept:boolean) {
        const tr=decide(editor.state,accept,change);
        if(editor.isEditable && tr) editor.view.dispatch(tr);
      }
      return <section key={i} className="border-t pt-2 space-y-2">
        <button type="button" disabled={locked} className="text-primary font-semibold hover:underline" onClick={()=>jump(fromB,toB)}>{i+1}. {label}</button>
        <div className="whitespace-pre-wrap break-words max-h-36 overflow-auto">
          {before && before!==after && <del className="block text-red-700">{before}</del>}
          {after && <span className="block text-green-800">{after}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="bg-primary text-white rounded px-2 py-1 disabled:opacity-50" disabled={locked} onClick={()=>resolve(true)}>Accept</button>
          <button type="button" className="border rounded px-2 py-1 disabled:opacity-50" disabled={locked} onClick={()=>resolve(false)}>Reject</button>
        </div>
      </section>;
    })}
    <h3 className="font-semibold border-t pt-2">Komentar ({notes.length})</h3>
    {!notes.length && <p>Pilih teks lalu gunakan Insert → Comment.</p>}
    {notes.map(note=><button key={note.from} type="button" disabled={locked} className="block text-left break-words hover:underline"
      onClick={()=>jump(note.from,note.to)}>{note.title}</button>)}
  </aside>;
}
