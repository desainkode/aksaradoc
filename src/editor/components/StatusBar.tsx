import {useControls} from "../control";
import { type Editor, useEditorState } from "@tiptap/react";
import { Minus, Plus } from "lucide-react";
import { useParts } from "../runningParts";
import { modes, useWorkspace } from "../workspace";
import { useActions } from "./DocumentActions";
import { proofKey } from "../spelling";
import { reviewKey } from "../review";
import { wordCount } from "../wordCount";

export function StatusBar({ editor }: { editor: Editor | null }) {
  const { settings: s,update } = useWorkspace();
  const parts=useParts();
  const {drafts}=useActions();
  const {options}=useControls();
  const zoom=s.zoom;
  const revisions=useEditorState({editor,selector:({editor})=>{
    const review=editor && reviewKey.getState(editor.state);
    return review?.base ? review.changes.length : null;
  }});
  const count=useEditorState({editor,selector:({editor})=>{
    const proof=editor && proofKey.getState(editor.state);
    return proof?.enabled ? proof.issues.length : null;
  }});
  const setZoom=(zoom:number)=>update({zoom,fit:""});
  const words = useEditorState({
    editor,
    selector: ({ editor }) => editor ? wordCount(editor.state.doc) : 0,
  });
  return (
    <div className="aksara-status flex shrink-0 items-center gap-4 px-3 bg-status border-t border-border text-text-secondary whitespace-nowrap">
      <span className="hidden sm:inline">Page {parts.page} of {s.pages}</span>
      <span>{words ?? 0} {words===1?"word":"words"}</span>
      {revisions!=null && <button type="button" className="text-primary font-semibold" onClick={()=>update({pane:"review"})}>
        Track On ({revisions})
      </button>}
      {drafts && <span role="status" title="Drafts stay in this browser">{drafts.state}</span>}
      <button type="button" className="hidden sm:inline hover:text-primary" style={{display:options.features?.spelling===false?"none":undefined}} aria-pressed={s.pane==="spelling"}
        onClick={()=>update({pane:s.pane==="spelling"?"":"spelling"})}>
        Ejaan {count==null?"nonaktif":"("+count+")"}
      </button>
      <div className="ml-auto flex items-center gap-2">
        <select aria-label="View mode" value={s.mode} onChange={e=>update({mode:e.target.value,fit:""})} className="hidden sm:block bg-transparent">
          {modes.map(mode=><option key={mode}>{mode}</option>)}
        </select>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 50}
          onClick={() => setZoom(Math.max(50, zoom - 10))}><Minus size={14} /></button>
        <input type="range" aria-label="Zoom" min="50" max="150" step="1" value={zoom}
          aria-valuetext={zoom + "%"} onChange={event => setZoom(Number(event.target.value))}
          className="w-24 sm:w-36 accent-primary" />
        <button type="button" aria-label="Zoom in" disabled={zoom >= 150}
          onClick={() => setZoom(Math.min(150, zoom + 10))}><Plus size={14} /></button>
        <button type="button" title="Reset zoom" className="w-9 hover:text-primary" onClick={() => setZoom(100)}>{zoom}%</button>
      </div>
    </div>
  );
}



