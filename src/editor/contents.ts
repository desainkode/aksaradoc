import { Node, type Editor } from "@tiptap/react";
import type { Node as DocNode } from "@tiptap/pm/model";
import { closeHistory } from "@tiptap/pm/history";

export type HeadingEntry={label:string;pos:number;depth:number};

export function outline(doc:DocNode,limit=6) {
  const entries:HeadingEntry[]=[];
  doc.descendants((node,pos)=>{
    if(node.type.name!=="heading") return !node.isTextblock;
    const label=node.textContent.trim();
    if(label && node.attrs.level<=limit) entries.push({label,pos,depth:node.attrs.level});
    return false;
  });
  return entries;
}

export function goToHeading(editor:Editor,pos:number) {
  if(editor.state.doc.nodeAt(pos)?.type.name!=="heading") return;
  editor.chain().focus().setTextSelection(pos+1).scrollIntoView().run();
  const el=editor.view.nodeDOM(pos);
  if(el instanceof HTMLElement) el.scrollIntoView({block:"center",inline:"nearest"});
}

export function contentsPosition(doc:DocNode) {
  let result=-1;
  doc.forEach((node,pos)=>{if(result<0 && node.type.name==="tableOfContents") result=pos;});
  return result;
}

export function setContents(editor:Editor,depth:number|null) {
  if(!editor.isEditable) return;
  const {doc,selection,tr}=editor.state;
  const pos=contentsPosition(doc);
  closeHistory(tr);
  if(pos>=0) {
    if(depth===null) tr.delete(pos,pos+1);
    else tr.setNodeMarkup(pos,undefined,{depth});
  } else if(depth) {
    const start=selection.$from.depth ? selection.$from.before(1) : selection.from;
    tr.insert(start,editor.schema.nodes.tableOfContents.create({depth}));
  }
  if(tr.docChanged) editor.view.dispatch(tr.scrollIntoView());
}

export function contentsRows(doc:DocNode,depth:number) {
  const rows:HTMLElement[]=[];
  function row(className:string,text:string) {
    const el=document.createElement("div");
    el.className="toc-line "+className;
    el.textContent=text;
    rows.push(el);
    return el;
  }
  row("toc-title","Daftar Isi");
  for(const {label,pos,depth:level} of outline(doc,depth)) {
    const el=row("toc-entry","");
    el.dataset.heading=String(pos);
    el.style.paddingInlineStart=(level-1)*0.9+"em";
    el.title=label;
    const name=document.createElement("span");
    name.textContent=label;
    const dots=document.createElement("span");
    dots.className="toc-dots";
    const number=document.createElement("span");
    number.className="toc-number";
    el.append(name,dots,number);
  }
  if(rows.length===1) row("toc-empty","Belum ada judul.");
  return rows;
}

export function renderContents(root:HTMLElement,doc:DocNode) {
  for(const el of root.querySelectorAll<HTMLElement>("[data-toc-depth]"))
    el.replaceChildren(...contentsRows(doc,Number(el.dataset.tocDepth)));
}

export const Contents=Node.create({
  name:"tableOfContents",group:"block",atom:true,selectable:true,
  addAttributes:()=>({depth:{default:3,rendered:false,parseHTML:el=>{
    const value=Number(el.getAttribute("data-toc-depth"));
    return Number.isInteger(value) && value>=1 && value<=6 ? value : 3;
  }}}),
  parseHTML:()=>[{tag:"div[data-toc-depth]"}],
  renderHTML:({node})=>["div",{"data-toc-depth":node.attrs.depth,contenteditable:"false"},"Daftar Isi"],
  addNodeView() {
    return ({node,editor})=>{
      const dom=document.createElement("div");
      dom.dataset.tocDepth=String(node.attrs.depth);
      dom.contentEditable="false";
      dom.setAttribute("aria-label","Daftar Isi");
      dom.addEventListener("click",event=>{
        const row=(event.target as HTMLElement).closest<HTMLElement>("[data-heading]");
        if(row) goToHeading(editor,Number(row.dataset.heading));
      });
      return {dom,ignoreMutation:()=>true,stopEvent:event=>
        event.target instanceof Element && !!event.target.closest("[data-heading]")};
    };
  },
});
