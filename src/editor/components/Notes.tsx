import { useState } from "react";
import { type Editor, useEditorState } from "@tiptap/react";
import { X } from "lucide-react";
import { Dialog } from "./Dialog";
import { Tool } from "./dropdowns/Controls";
import { useWorkspace } from "../workspace";
import { useParts } from "../runningParts";
import { collectNotes, removeNote, saveNote, type Note, type NoteKind } from "../notes";

function NoteDialog({editor,kind,note,close}:{editor:Editor;kind:NoteKind;note?:Note;close:()=>void}) {
  const {update}=useWorkspace();
  const [error,warn]=useState("");
  return <Dialog title={kind==="footnote"?"Footnote":"Endnote"} action={note?"Simpan":"Sisipkan"} close={close}
    submit={data=>{
      const text=String(data.get("text")??"");
      if(!text.trim()) return warn("Isi catatan terlebih dahulu.");
      if(!saveNote(editor,data.get("kind") as NoteKind,text,note)) return warn("Pilih posisi di dalam paragraf yang dapat disunting.");
      close();
      update({pane:"notes"});
      editor.commands.focus();
    }}>
    <label>Jenis<select name="kind" defaultValue={kind}>
      <option value="footnote">Catatan kaki</option>
      <option value="endnote">Catatan akhir</option>
    </select></label>
    <label>Isi catatan<textarea name="text" required autoFocus rows={5} defaultValue={note?.text}/></label>
    {error && <p role="alert">{error}</p>}
  </Dialog>;
}

export function NoteTools({editor}:{editor:Editor}) {
  const [kind,open]=useState<NoteKind|null>(null);
  const {settings,update}=useWorkspace();
  return <>
    <div className="tool-stack">
      <Tool label="Footnote" onClick={()=>open("footnote")}>Footnote</Tool>
      <Tool label="Endnote" onClick={()=>open("endnote")}>Endnote</Tool>
    </div>
    <Tool label="Notes" active={settings.pane==="notes"} onClick={()=>update({pane:settings.pane==="notes"?"":"notes"})}>Notes</Tool>
    {kind && <NoteDialog editor={editor} kind={kind} close={()=>open(null)}/>}
  </>;
}

export function NotesPane({editor}:{editor:Editor}) {
  const {settings,update,readOnly}=useWorkspace();
  const {editing}=useParts();
  const [draft,edit]=useState<Note|null>(null);
  const notes=useEditorState({editor,selector:({editor})=>editor.state.doc,equalityFn:Object.is});
  const entries=collectNotes(notes);
  const pos=useEditorState({editor,selector:({editor})=>editor.state.selection.from});
  const locked=readOnly || settings.mode==="Read Mode" || editing!=="body";
  return <aside className="w-72 max-w-[44vw] shrink-0 overflow-auto border-r p-3 text-xs space-y-3" aria-label="Notes">
    <div className="flex justify-between font-semibold">Catatan ({entries.length})
      <button type="button" aria-label="Tutup catatan" onClick={()=>update({pane:""})}><X size={16}/></button>
    </div>
    {!entries.length && <p>Pilih More → Review → Footnote atau Endnote untuk menambahkan catatan.</p>}
    {entries.map(note=><section key={note.pos} className={"border-t py-2 px-1 "+(pos===note.pos?"bg-blue-50":"")}>
      <button type="button" className="font-semibold text-primary hover:underline" onClick={()=>{
        editor.chain().focus().setNodeSelection(note.pos).scrollIntoView().run();
        const ref=editor.view.nodeDOM(note.pos);
        if(ref instanceof HTMLElement) ref.scrollIntoView({block:"center",inline:"nearest"});
      }}>{note.kind==="footnote"?"Catatan kaki":"Catatan akhir"} {note.label}</button>
      <p className="my-2 break-words whitespace-pre-wrap">{note.text}</p>
      {!locked && <div className="flex gap-3">
        <button type="button" className="text-primary hover:underline" onClick={()=>edit(note)}>Edit</button>
        <button type="button" className="text-red-700 hover:underline" onClick={()=>removeNote(editor,note)}>Hapus</button>
      </div>}
    </section>)}
    {draft && <NoteDialog editor={editor} note={draft} kind={draft.kind} close={()=>edit(null)}/>}
  </aside>;
}
