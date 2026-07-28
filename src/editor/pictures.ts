import type {Editor} from "@tiptap/react";
import {NodeSelection} from "@tiptap/pm/state";
import {closeHistory} from "@tiptap/pm/history";

export function selectedPicture(editor:Editor) {
  const s=editor.state.selection;
  return s instanceof NodeSelection && s.node.type.name==="picture" ? s : null;
}

export const percent=(n:number)=>Math.max(1,Math.min(100,Math.round(n*100)/100));

export function patchPicture(editor:Editor,patch:Record<string,unknown>) {
  if(editor.isDestroyed || !editor.isEditable) return;
  const selected=selectedPicture(editor);
  if(!selected) return;
  const {from,node}=selected;
  const {doc,tr}=editor.state;
  function update(pos:number) {
    const old=doc.nodeAt(pos)!;
    const attrs={...old.attrs,...patch};
    // Imported CSS may override the width or alignment. Preserve unrelated styling.
    if(attrs.extraStyle && ("width" in patch || "align" in patch)) {
      const style=document.createElement("span").style;
      style.cssText=attrs.extraStyle;
      if("width" in patch) for(const key of ["width","height","min-width","max-width","min-height","max-height"]) style.removeProperty(key);
      if("align" in patch) {
        style.removeProperty("margin-left");
        style.removeProperty("margin-right");
      }
      attrs.extraStyle=style.cssText||null;
    }
    if(!old.hasMarkup(old.type,attrs,old.marks)) tr.setNodeMarkup(pos,undefined,attrs);
  }
  if(node.attrs.groupId && !("src" in patch)) doc.descendants((n,pos)=>{
    if(n.type.name==="picture" && n.attrs.groupId===node.attrs.groupId) update(pos);
  });
  else update(from);
  if(tr.docChanged) {
    tr.setSelection(NodeSelection.create(tr.doc,from));
    editor.view.dispatch(closeHistory(tr));
  }
}
export function alignPicture(editor:Editor,align:string) {
  patchPicture(editor,{align,wrap:"none",x:0});
  editor.view.focus();
}

// The editor stores percentages. Measure against the containing cell or column,
// not the screen width, so zoom does not affect the stored value.
export function pictureSize(img:HTMLImageElement) {
  const parent=img.parentElement!;
  const style=getComputedStyle(parent);
  const inner=parent.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
  const rendered=getComputedStyle(img);
  const width=parseFloat(rendered.width)||img.offsetWidth;
  const relative=img.style.width.endsWith("%")?parseFloat(img.style.width):0;
  const available=relative && relative<=100 && width ? width*100/relative : inner;
  return {width,height:parseFloat(rendered.height)||img.offsetHeight,available:available||inner||1};
}
