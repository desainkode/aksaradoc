import { FileText, Printer, Redo2, Save, Undo2, Share2 } from "lucide-react";
import { useEditorState } from "@tiptap/react";
import { useParts } from "../runningParts";
import { useWorkspace } from "../workspace";
import { useActions } from "./DocumentActions";

export function TitleBar() {
  const {active}=useParts();
  const {settings:s,update,readOnly}=useWorkspace();
  const {save,preview,share,busy}=useActions();
  const actions=useEditorState({editor:active,selector:({editor})=>({
    undo:editor?.can().undo(),redo:editor?.can().redo(),
  })});
  return <div className="aksara-title">
    <FileText size={18} aria-hidden="true"/>
    <button type="button" title="Save JSON (Ctrl+S)" aria-label="Save document" onClick={save}><Save/></button>
    <button type="button" title="Undo (Ctrl+Z)" disabled={readOnly || !actions?.undo || s.mode==="Read Mode"}
      onClick={()=>active?.chain().focus().undo().run()}><Undo2/></button>
    <button type="button" title="Redo (Ctrl+Y)" disabled={readOnly || !actions?.redo || s.mode==="Read Mode"}
      onClick={()=>active?.chain().focus().redo().run()}><Redo2/></button>
    <button type="button" title="Print preview (Ctrl+P)" aria-label="Print preview" onClick={()=>preview()}><Printer/></button>
    <input aria-label="Document name" readOnly={readOnly} value={s.title} maxLength={120} onFocus={e=>e.target.select()}
      onChange={e=>update({title:e.target.value})}
      onBlur={()=>{if(!readOnly) update({title:s.title.trim()||"Document1"});}}
      onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur();}}/>
    <button className="share-document" type="button" aria-label="Share" title="Share" disabled={busy} onClick={share}><Share2/>Share</button>
  </div>;
}
