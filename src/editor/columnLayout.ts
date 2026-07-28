import type { Editor } from "@tiptap/react";
import { Decoration } from "@tiptap/pm/view";
import { paginate, type Placement } from "./print";
import { setLayout } from "./pagination";
import type { Settings } from "./workspace";
import type { useRunningParts } from "./runningParts";

type Rect={x:number;y:number;width:number;height:number};
const px=(n:number)=>Math.round(n*64)/64+"px";
const position=(box:Rect)=>`--flow-x:${px(box.x)};--flow-y:${px(box.y)};--flow-w:${px(box.width)}`;

// Measure without the workspace zoom transform. Only decorations go into the
// editable view, so the original nodes, selections and undo history survive.
export function columnLayout(editor:Editor,s:Settings,parts:ReturnType<typeof useRunningParts>,gap:number) {
  const root=document.createElement("div");
  root.className="aksaradoc-root flow-measure";
  root.style.cssText="position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none";
  root.setAttribute("aria-hidden","true");
  root.inert=true;
  document.body.append(root);
  const placements:Placement[]=[];
  const decorations:Decoration[]=[];
  const contents=new Map<number,HTMLElement[]>();
  try {
    const result=paginate(root,s,parts,placements);
    const pages=Array.from(root.children,el=>el.getBoundingClientRect());
    const groups=new Map<number,Placement[]>();
    for(const part of placements) {
      if(!groups.has(part.pos)) groups.set(part.pos,[]);
      groups.get(part.pos)!.push(part);
    }
    function rect(part:Placement,el:Element=part.el):Rect {
      const page=pages[part.page-1];
      const r=el.getBoundingClientRect();
      return {x:r.left-page.left,y:r.top-page.top+(part.page-1)*(page.height+gap),width:r.width,height:r.height};
    }
    function place(pos:number,size:number,box:Rect,extra="") {
      decorations.push(Decoration.node(pos,pos+size,{class:"flow-block",style:position(box)+extra}));
    }
    for(const [pos,fragments] of groups) {
      const node=editor.state.doc.nodeAt(pos)!;
      const first=fragments[0];
      const initial=rect(first);
      if(node.type.name==="tableOfContents") {
        decorations.push(Decoration.node(pos,pos+node.nodeSize,{class:"flow-split"}));
        contents.set(pos,fragments.map(part=>{
          const row=part.el.cloneNode(true) as HTMLElement;
          row.classList.add("flow-block");
          row.style.cssText+=";"+position(rect(part));
          return row;
        }));
      } else if(node.type.name==="pageBreak") {
        const last=first.el.lastElementChild;
        const edge=last?rect(first,last):null;
        initial.y+=Math.min(initial.height-1,edge?edge.y+edge.height-initial.y:0);
        place(pos,node.nodeSize,initial);
      } else if(fragments.length===1) {
        place(pos,node.nodeSize,initial);
      } else if(node.isTextblock) {
        // Keep a single editable paragraph. A zero-height block ends each run;
        // a right float narrows only the runs in unequal columns.
        const boxes=fragments.map(f=>rect(f));
        const width=Math.max(...boxes.map(b=>b.width));
        place(pos,node.nodeSize,{...initial,width});
        let naturalY=initial.y;
        fragments.forEach(({start,end},i)=>{
          const b=boxes[i],from=pos+1+start;
          const narrow=width-b.width;
          if(i || narrow>0) decorations.push(Decoration.widget(from,()=>{
            const stop=document.createElement("span");
            stop.className="flow-stop";
            stop.setAttribute("aria-hidden","true");
            if(narrow>0) {
              const guard=document.createElement("span");
              guard.style.cssText="float:right;width:"+px(narrow)+";height:"+px(Math.max(0,b.height-0.5));
              stop.append(guard);
            }
            return stop;
          },{marks:[],side:-1,key:"stop-"+narrow+"-"+b.height}));
          const dx=b.x-initial.x,dy=b.y-naturalY;
          if(dx || dy) decorations.push(Decoration.inline(from,pos+1+end,{
            style:"position:relative;left:"+px(dx)+";top:"+px(dy),
          }));
          naturalY+=b.height;
        });
      } else {
        // Keep the original cell and list-item nodes editable at their measured
        // positions. Repeated heading rows are presentation-only copies.
        decorations.push(Decoration.node(pos,pos+node.nodeSize,{class:"flow-split"}));
        const offsets:number[]=[];
        node.forEach((_,offset)=>offsets.push(pos+1+offset));
        const priorBottom=new Map<number,number>();
        for(const part of fragments) {
          const table=node.type.name==="table";
          const rows=table?Array.from((part.el as HTMLTableElement).rows):Array.from(part.el.children);
          // The first oversized row can share a group with the table header.
          // Use presentation copies for those headers on continuation pages.
          const continuation=part.piece?.from.some(n=>n>0);
          const repeated=continuation?rows.length-1:part.repeat;
          rows.forEach((row,j)=>{
            if(j<repeated) {
              if(j!==0) return;
              const box=rect(part,row);
              // Retain theme, banding and actual column widths on repeated headings.
              const copy=part.el.cloneNode(false) as HTMLTableElement;
              copy.className="flow-block flow-copy";
              copy.setAttribute("aria-hidden","true");
              copy.style.cssText+=";"+position(box);
              copy.dataset.partial="true";
              const group=copy.createTBody();
              for(const original of rows.slice(0,repeated)){
                const clone=original.cloneNode(true) as HTMLTableRowElement;
                for(const [k,cell] of Array.from(clone.cells).entries()){
                  cell.style.width=px(original.children[k].getBoundingClientRect().width);
                }
                group.append(clone);
              }
              copy.querySelectorAll("[id]").forEach(el=>{if(!el.closest("svg")) el.removeAttribute("id");});
              decorations.push(Decoration.widget(pos,()=>copy,{side:-1,key:"heading-"+copy.outerHTML}));
              return;
            }
            const i=part.start+j-part.repeat;
            const child=node.child(i);
            if(!table) return place(offsets[i],child.nodeSize,rect(part,row));
            const actual=Array.from(row.children).filter(el=>!el.hasAttribute("data-flow-blank"));
            for(const blank of row.querySelectorAll<HTMLElement>(":scope > [data-flow-blank]")) {
              const box=rect(part,blank);
              const copy=blank.cloneNode(false) as HTMLElement;
              copy.classList.add("flow-block","flow-copy");
              copy.setAttribute("aria-hidden","true");
              copy.style.cssText+=";"+position(box)+";height:"+px(box.height);
              decorations.push(Decoration.widget(pos,()=>copy,{side:-1,key:"span-"+copy.outerHTML}));
            }
            child.forEach((cell,offset,k)=>{
              const box=rect(part,actual[k]);
              // Absolutely positioned cells no longer share collapsed borders.
              const style=getComputedStyle(actual[k]);
              const left=parseFloat(style.borderLeftWidth)/2,top=parseFloat(style.borderTopWidth)/2;
              box.x-=left;box.y-=top;
              box.width+=left+parseFloat(style.borderRightWidth)/2;
              box.height+=top+parseFloat(style.borderBottomWidth)/2;
              const cellPos=offsets[i]+1+offset;
              if(part.piece && j===rows.length-1) {
                const from=part.piece.from[k],to=part.piece.to[k];
                const measured=actual[k];
                const body=measured.firstElementChild;
                const last=measured.lastElementChild;
                if(!continuation) place(cellPos,cell.nodeSize,box,";height:auto;overflow:visible;background:transparent;border-color:transparent");
                // Only the empty cell background repeats. Text stays editable in
                // its single original ProseMirror node, with gaps as decorations.
                const shell=measured.cloneNode(false) as HTMLElement;
                shell.removeAttribute("id");
                shell.classList.add("flow-block","flow-copy");
                shell.setAttribute("aria-hidden","true");
                shell.style.cssText+=";"+position(box)+";height:"+px(box.height)+";pointer-events:none";
                decorations.push(Decoration.widget(pos,()=>shell,{side:-1,key:"cell-"+cellPos+"-"+shell.outerHTML}));
                if(body && last && to>from) {
                  const previous=priorBottom.get(cellPos);
                  if(previous!=null) {
                    const boundary=cell.resolve(from).depth===0;
                    const gap=rect(part,body).y-previous;
                    const next=boundary?cell.childAfter(from).node:null;
                    const at=cellPos+1+from+(next?.isTextblock?1:0);
                    decorations.push(Decoration.widget(at,()=>{
                      const spacer=document.createElement(next&&!next.isTextblock?"div":"span");
                      spacer.className="flow-stop";
                      spacer.style.height=px(Math.max(0,gap));
                      spacer.setAttribute("aria-hidden","true");
                      return spacer;
                    },{side:-1,marks:[],key:"cell-gap-"+at+"-"+gap}));
                  }
                  const tail=rect(part,last);
                  priorBottom.set(cellPos,tail.y+tail.height);
                }
                return;
              }
              place(cellPos,cell.nodeSize,box,";height:"+px(box.height));
            });
          });
        }
      }
    }
    // Notes are measured with the print layout. Their text stays outside the
    // editable body so it cannot be duplicated by copy, undo or re-pagination.
    Array.from(root.children).forEach((page,index)=>{
      for(const el of page.querySelectorAll<HTMLElement>(".note-footnotes:not(:empty),.note-endnote")) {
        const r=el.getBoundingClientRect(),origin=pages[index];
        const box={x:r.left-origin.left,y:r.top-origin.top+index*(origin.height+gap),width:r.width,height:r.height};
        const copy=el.cloneNode(true) as HTMLElement;
        copy.classList.add("flow-block","note-copy");
        copy.style.cssText=position(box);
        decorations.push(Decoration.widget(editor.state.doc.content.size,()=>copy,
          {key:"note-"+copy.outerHTML,side:1,marks:[]}));
      }
    });
    setLayout(editor,decorations);
    for(const [pos,rows] of contents) {
      const dom=editor.view.nodeDOM(pos);
      if(dom instanceof HTMLElement) dom.replaceChildren(...rows);
    }
    return result;
  } finally {
    root.remove();
  }
}
