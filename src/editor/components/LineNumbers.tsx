import { useLayoutEffect, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/react";

interface Line { x: number; y: number; bottom: number }

// Read visual lines from browser text fragments, including wraps and mixed marks.
// Keep the labels outside ProseMirror so copy, selection and JSON stay clean.
export function LineNumbers({editor,surface,scale}:{
  editor:Editor; surface:RefObject<HTMLDivElement|null>; scale:number;
}) {
  const [lines,setLines]=useState<Line[]>([]);
  useLayoutEffect(()=>{
    const root=surface.current!;
    const body=editor.view.dom;
    let frame=0;
    function measure() {
      const origin=root.getBoundingClientRect();
      const results:Line[]=[];
      const range=document.createRange();
      for(const block of body.querySelectorAll<HTMLElement>(":scope > :is(p,h1,h2,h3,h4,h5,h6)")) {
        const boxes=Array.from(block.getClientRects());
        const start=results.length;
        const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
        for(let node=walker.nextNode(); node; node=walker.nextNode()) {
          if(node.nodeType===Node.TEXT_NODE) range.selectNodeContents(node);
          else if(node.nodeName==="BR") range.selectNode(node);
          else continue;
          for(const rect of range.getClientRects()) {
            if(!rect.height) continue;
            const box=boxes.find(b=>rect.left>=b.left-1 && rect.left<=b.right+1 && rect.top<b.bottom && rect.bottom>b.top);
            const x=((box?.left ?? rect.left)-origin.left)/scale;
            const y=(rect.top-origin.top)/scale;
            const bottom=(rect.bottom-origin.top)/scale;
            const previous=results.at(-1);
            if(results.length>start && previous && Math.abs(previous.x-x)<1 && y<previous.bottom-1 && bottom>previous.y+1) {
              previous.bottom=Math.max(previous.bottom,bottom);
            } else results.push({x,y,bottom});
          }
        }
        if(results.length===start && boxes[0]) {
          const y=(boxes[0].top-origin.top)/scale;
          results.push({x:(boxes[0].left-origin.left)/scale,y,bottom:y+18});
        }
      }
      setLines(results);
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);}
    const observer=new ResizeObserver(schedule);
    observer.observe(root); observer.observe(body);
    editor.on("update",schedule);schedule();
    return ()=>{editor.off("update",schedule);observer.disconnect();cancelAnimationFrame(frame);};
  },[editor,surface,scale]);
  return <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none text-slate-500 text-[10px]">
    {lines.map((line,i)=><span key={i} className="absolute text-right w-8 -translate-y-1/2"
      style={{left:Math.max(-20,line.x-41),top:(line.y+line.bottom)/2}}>{i+1}</span>)}
  </div>;
}
