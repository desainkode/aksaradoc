import { Node, type Editor } from "@tiptap/react";
import type { Node as DocNode } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { closeHistory } from "@tiptap/pm/history";

export type NoteKind="footnote"|"endnote";
export type Note={kind:NoteKind;text:string;pos:number;label:string;node:DocNode};

export function collectNotes(doc:DocNode) {
  const notes:Note[]=[];
  let foot=0,end=0;
  doc.descendants((node,pos)=>{
    if(node.type.name!=="noteReference") return;
    const {kind,text}=node.attrs;
    notes.push({kind,text,node,pos,label:kind==="footnote"?String(++foot):"E"+(++end)});
  });
  return notes;
}

function markers(doc:DocNode) {
  return DecorationSet.create(doc,collectNotes(doc).map(note=>
    Decoration.node(note.pos,note.pos+1,{"data-label":note.label,"data-note-pos":String(note.pos),
      "aria-label":note.label+" "+note.text})));
}

export const NoteReference=Node.create({
  name:"noteReference",inline:true,group:"inline",atom:true,selectable:true,
  addAttributes:()=>({
    kind:{default:"footnote",rendered:false,parseHTML:el=>el.dataset.noteKind==="endnote"?"endnote":"footnote"},
    text:{default:"",rendered:false,parseHTML:el=>el.title},
  }),
  parseHTML:()=>[{tag:"span[data-note-kind][title]"}],
  renderHTML:({node})=>["span",{"data-note-kind":node.attrs.kind,title:node.attrs.text,contenteditable:"false"}],
  addProseMirrorPlugins:()=>[new Plugin<DecorationSet>({
    state:{init:(_,state)=>markers(state.doc),apply:(tr,old)=>tr.docChanged?markers(tr.doc):old},
    props:{decorations(state){return this.getState(state);}},
  })],
});

export function saveNote(editor:Editor,kind:NoteKind,text:string,existing?:Note) {
  if(!editor.isEditable || !text.trim()) return false;
  const {doc,selection,tr,schema}=editor.state;
  const attrs={kind,text:text.trim()};
  closeHistory(tr);
  if(existing) {
    if(doc.nodeAt(existing.pos)!==existing.node) return false;
    tr.setNodeMarkup(existing.pos,undefined,attrs);
  } else {
    const end=selection.$to;
    if(!end.parent.inlineContent || end.parent.type.spec.code) return false;
    tr.insert(end.pos,schema.nodes.noteReference.create(attrs));
  }
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

export function removeNote(editor:Editor,note:Note) {
  if(!editor.isEditable || editor.state.doc.nodeAt(note.pos)!==note.node) return;
  editor.view.dispatch(closeHistory(editor.state.tr).delete(note.pos,note.pos+1));
}
