import { useLayoutEffect, useRef } from "react";
import { EditorContent, type Editor } from "@tiptap/react";
import { DOMSerializer, type Node } from "@tiptap/pm/model";
import { dimensions, useWorkspace } from "../workspace";
import { useParts, type Part } from "../runningParts";

function Mirror({ editor, doc }: {editor:Editor|null;doc?:Node}) {
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!ref.current) return;
    ref.current.replaceChildren();
    if(editor && doc) ref.current.appendChild(DOMSerializer.fromSchema(editor.schema).serializeFragment(doc.content));
  },[doc,editor]);
  return <div ref={ref} className="running-text" aria-hidden="true"/>;
}

export function PageBand({part,page,margin}:{part:Part;page:number;margin:number}) {
  const content=useRef<HTMLDivElement>(null);
  const parts=useParts();
  const {settings:s,readOnly}=useWorkspace();
  const {margins:m,height}=dimensions(s);
  const isTop=part==="header";
  const group=parts[part];
  const editing=parts.editing!=="body";
  const active=parts.editing===part && page===parts.page;
  const side=isTop?"top":"bottom";
  const doc=group.content(page);
  const offset=Math.min(isTop?s.headerEdge:s.footerEdge,height/2-0.6);
  const numbered=s.number===(isTop?"Top":"Bottom") && !(s.differentFirst && (page===1||s.sectionStarts.includes(page)));
  const filled=active || numbered || (doc && (doc.childCount>1 || doc.firstChild?.type.name!=="paragraph" || !!doc.firstChild.content.size));
  const name=isTop?"Header":"Footer";
  const flip=s.mirrored && page%2===0;
  useLayoutEffect(()=>{
    const root=content.current!;
    function positionStops() {
      const stops=root.querySelectorAll<HTMLElement>("[data-stop]");
      for(const stop of stops) stop.style.width="0px";
      for(const stop of stops) {
        const block=stop.parentElement!;
        const range=document.createRange();
        range.setStartAfter(stop);
        range.setEnd(block,block.childNodes.length);
        const bounds=block.getBoundingClientRect();
        const scale=s.zoom/100;
        const advance=stop.getBoundingClientRect().left-bounds.left;
        const textWidth=range.getBoundingClientRect().width;
        const ratio=stop.dataset.stop==="Right"?1:stop.dataset.stop==="Center" ? 0.5 : 0;
        const space=ratio===0?Math.max(0,48-advance/scale):((bounds.width-textWidth)*ratio-advance)/scale;
        stop.style.width=Math.max(0,space-1)+"px";
      }
    }
    if(!root.querySelector("[data-stop]")) return;
    positionStops();
    const observer=new ResizeObserver(positionStops);
    observer.observe(root);
    return ()=>observer.disconnect();
  },[doc,active,s.zoom,s.pages,page,numbered]);
  return <div className="page-band" data-part={part} data-active={active}
    data-narrow={(flip?m.right:m.left)<3} data-editing={editing} data-read={readOnly || s.mode==="Read Mode"}
    title={active || readOnly || s.mode==="Read Mode"?undefined:"Double-click to edit "+name}
    style={{[side]:0,height:Math.max(0.35,margin)+"cm",
      "--page-field":'"'+page+'"',"--pages-field":'"'+s.pages+'"'} as React.CSSProperties}
    onDoubleClick={e=>{e.stopPropagation();if(!active) parts.go(part,page);}}>
    {editing && <button type="button" className="band-label" aria-label={"Edit "+name+" on page "+page} onClick={()=>parts.go(part,page)}>
      {name}{page===parts.page && parts.variant.section>0?" · Section "+(parts.variant.section+1):""}
    </button>}
    <div ref={content} className="band-content" data-filled={!!filled} style={{[side]:Math.max(0,offset)+"cm",
      left:(flip?m.right:m.left)+"cm",right:(flip?m.left:m.right)+"cm"}}>
      {active ? <EditorContent editor={group.editor}/> : <Mirror editor={group.editor} doc={doc}/>}
      {numbered && <output>{page}</output>}
    </div>
  </div>;
}



