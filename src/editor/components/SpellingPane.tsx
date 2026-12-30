import { useEditorState, type Editor } from "@tiptap/react";
import { X } from "lucide-react";
import { proofKey, correct } from "../spelling";
import { useWorkspace } from "../workspace";

export function SpellingPane({editor}:{editor:Editor}) {
  const {update,settings,readOnly}=useWorkspace();
  const proof=useEditorState({editor,selector:({editor})=>proofKey.getState(editor.state)});
  if(!proof) return null;
  const {enabled,auto,ignored,issues}=proof;
  const locked=readOnly || settings.mode==="Read Mode" || !editor.isEditable;
  function configure(change:Partial<Pick<NonNullable<typeof proof>,"enabled"|"auto"|"ignored">>) {
    editor.view.dispatch(editor.state.tr.setMeta(proofKey,change).setMeta("addToHistory",false));
  }
  return <aside aria-label="Ejaan" className="w-64 max-w-[42vw] shrink-0 overflow-auto border-r p-3 text-xs space-y-3">
    <div className="flex justify-between font-semibold">Ejaan · Bahasa Indonesia
      <button type="button" aria-label="Tutup panel ejaan" onClick={()=>update({pane:""})}><X size={16}/></button>
    </div>
    <label className="flex gap-2"><input type="checkbox" checked={enabled}
      onChange={e=>configure({enabled:e.target.checked})}/>Periksa ejaan</label>
    <label className="flex gap-2"><input type="checkbox" disabled={!enabled} checked={enabled && auto}
      onChange={e=>configure({auto:e.target.checked})}/>AutoCorrect</label>
    <p className="text-slate-600">AutoCorrect memperbaiki kata dalam daftar lokal saat Anda mengetik spasi atau tanda baca. Gunakan Undo untuk membatalkan.</p>
    {ignored.size>0 && <button type="button" className="text-primary underline"
      onClick={()=>configure({ignored:new Set()})}>Periksa lagi kata yang diabaikan ({ignored.size})</button>}
    {enabled && <>
      <p role="status" className="font-semibold">{issues.length ? issues.length+" saran lokal" : "Tidak ada saran dari daftar lokal."}</p>
      {locked && <p>Aktifkan penyuntingan isi dokumen untuk mengganti kata.</p>}
      {issues.slice(0,50).map(item=><div key={item.from} className="border-t pt-2">
        <button type="button" className="hover:underline text-left break-words" title="Lihat dalam dokumen"
          onClick={()=>editor.chain().focus().setTextSelection({from:item.from,to:item.to}).scrollIntoView().run()}>
          {item.word} → <strong className="text-primary">{item.replacement}</strong>
        </button>
        <div className="flex flex-wrap gap-3 mt-2">
          <button type="button" disabled={locked} className="rounded bg-primary text-white px-2 py-1 disabled:opacity-50"
            onClick={()=>{
              const tr=correct(editor.state,item);
              if(editor.isEditable && tr) editor.view.dispatch(tr);
            }}>Ganti</button>
          <button type="button" className="hover:underline"
            onClick={()=>configure({ignored:new Set(ignored).add(item.word.toLowerCase())})}>Abaikan semua</button>
        </div>
      </div>)}
      {issues.length>50 && <p>Menampilkan 50 saran pertama.</p>}
    </>}
  </aside>;
}
