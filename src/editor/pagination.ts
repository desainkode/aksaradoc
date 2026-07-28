import { Extension, type Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const key=new PluginKey<DecorationSet>("pageSpacing");
type Space={pos:number;height:number;row?:boolean};

export function setLayout(editor:Editor,decorations:Decoration[]) {
  const {state,view}=editor;
  const next=DecorationSet.create(state.doc,decorations);
  // Some prosemirror-view versions expose equality only at runtime.
  if("eq" in next && typeof next.eq==="function" && next.eq(key.getState(state) ?? DecorationSet.empty)) return;
  view.dispatch(state.tr.setMeta(key,next).setMeta("addToHistory",false));
}

// Page gaps are view-only. They never become part of copied text, JSON or undo.
export const Pagination=Extension.create({
  name:"pageSpacing",
  addProseMirrorPlugins() {
    return [new Plugin({
      key,
      state:{
        init:()=>DecorationSet.empty,
        apply:(tr,old)=>tr.getMeta(key) ?? old.map(tr.mapping,tr.doc),
      },
      props:{decorations:state=>key.getState(state)},
    })];
  },
});

export function setSpacing(editor:Editor,spaces:Space[]) {
  const {state,view}=editor;
  const old=key.getState(state)?.find().sort((a,b)=>a.from-b.from) ?? [];
  const widgets=spaces.map(({pos,height,row})=>{
    const size=Math.round(height*64)/64;
    return Decoration.widget(pos,()=>{
      const el=document.createElement(row?"tr":"span");
      el.className="auto-page-space";
      el.setAttribute("aria-hidden","true");
      el.style.height=size+"px";
      return el;
    },{side:-1,marks:[],key:(row?"row":"gap")+size});
  });
  if(old.length===widgets.length && old.every((d,i)=>d.from===widgets[i].from && d.spec.key===widgets[i].spec.key)) return;
  view.dispatch(state.tr.setMeta(key,DecorationSet.create(state.doc,widgets)).setMeta("addToHistory",false));
}

export function flowPages(editor:Editor,scale:number,height:number,gap:number,top:number,bottom:number) {
  const {view}=editor;
  const body=view.dom;
  const surface=body.closest(".sheet-surface");
  if(!surface) return null;
  const stride=height+gap;
  const spaces:Space[]=[];
  const breaks=new Map<HTMLElement,number>();
  const starts:number[]=[];
  let page=0,shift=0;
  const limit=()=>page*stride+height-bottom;
  const range=document.createRange();
  let rootIndex=0;
  const before=(el:Element)=>view.posAtDOM(el.parentNode!,
    el.parentNode===body ? rootIndex : Array.prototype.indexOf.call(el.parentNode!.childNodes,el),1);
  function advance(y:number,pos:number,row=false) {
    // An indivisible line taller than an empty page cannot benefit from another gap.
    if(y+shift<=page*stride+top+0.5) return;
    const size=++page*stride+top-y-shift;
    if(size>0) {
      spaces.push({pos,height:size,row});
      shift+=size;
    }
  }

  // Measure the continuous document in one read pass, ignoring the previous gaps.
  surface.setAttribute("data-measuring","");
  try {
    const origin=body.getBoundingClientRect().top;
    const local=(y:number)=>(y-origin)/scale;
    function lines(el:HTMLElement,y:number) {
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
      let first=true,lastBottom=-Infinity;
      const lineHeight=parseFloat(getComputedStyle(el).lineHeight)||0;
      for(let node=walker.nextNode();node;node=walker.nextNode()) {
        const text=node.nodeType===Node.TEXT_NODE;
        if(text) range.selectNodeContents(node);
        else if(node.nodeName==="BR") range.selectNode(node);
        else continue;
        for(const rect of range.getClientRects()) {
          if(!rect.height || rect.top<lastBottom-Math.max(1,rect.height*0.45)) continue;
          lastBottom=rect.bottom;
          const leading=Math.max(0,(lineHeight-rect.height/scale)/2);
          const start=first?y:local(rect.top)-leading;
          if(local(rect.bottom)+leading+shift>limit()+0.5) {
            let pos=before(el);
            if(!first && text) {
              // Locate the first character of the overflowing visual line.
              let lo=0,hi=node.textContent!.length;
              while(lo<hi) {
                const mid=(lo+hi)>>>1;
                range.setStart(node,mid);
                range.setEnd(node,mid+1);
                if(range.getBoundingClientRect().top<rect.top-0.5) lo=mid+1;
                else hi=mid;
              }
              pos=view.posAtDOM(node,lo,1);
            } else if(!first) pos=before(node as Element);
            advance(start,pos);
          }
          first=false;
        }
      }
      if(first) advance(y,before(el));
    }
    function place(el:HTMLElement) {
      const box=el.getBoundingClientRect();
      const y=local(box.top);
      if(el.dataset.paraPagebefore==="1")advance(y,before(el));
      let next=el.nextElementSibling;
      while(next?.classList.contains("auto-page-space"))next=next.nextElementSibling;
      if(el.dataset.paraKeepnext==="1"&&next&&!next.hasAttribute("data-break")){
        const end=Math.min(local(next.getBoundingClientRect().bottom),local(next.getBoundingClientRect().top)+(parseFloat(getComputedStyle(next).lineHeight)||20));
        if(end+shift>limit()+0.5&&end-y<=height-top-bottom)advance(y,before(el));
      }
      if(local(box.bottom)+shift<=limit()+0.5) return;
      if(box.height/scale<=height-top-bottom){
        const line=parseFloat(getComputedStyle(el).lineHeight)||0;
        const available=limit()-y-shift;
        if(el.dataset.paraKeeplines==="1"||(el.dataset.paraWidows==="1"&&(available<2*line||box.height/scale-available<line))){
          advance(y,before(el));return;
        }
      }
      if(el.matches("p,h1,h2,h3,h4,h5,h6,pre")) lines(el,y);
      else if(el.matches("ul,ol,blockquote,table,tbody") && box.height/scale>height-top-bottom) {
        for(const child of Array.from(el.children) as HTMLElement[]) {
          if(!child.classList.contains("auto-page-space")) place(child);
        }
      } else if(y+shift>page*stride+top+1) advance(y,before(el),el.tagName==="TR");
    }
    const children=body.childNodes;
    for(rootIndex=0;rootIndex<children.length;rootIndex++) {
      const el=children[rootIndex] as HTMLElement;
      if(el.nodeType!==1) continue;
      if(el.classList.contains("auto-page-space")) continue;
      const kind=el.dataset.break;
      if(!kind || ["Continuous","Column","New column"].includes(kind)) {place(el);continue;}
      page++;
      if((kind==="Even Page" && page%2===0)||(kind==="Odd Page" && page%2===1)) page++;
      if(["Next Page","Odd Page","Even Page"].includes(kind)) starts.push(page+1);
      const size=page*stride+top-local(el.getBoundingClientRect().top)-shift;
      breaks.set(el,Math.max(0,size));
      shift+=Math.max(0,size);
    }
  } finally {
    surface.removeAttribute("data-measuring");
  }
  for(const [el,size] of breaks) {
    const value=Math.round(size*64)/64+"px";
    if(el.style.height!==value) el.style.height=value;
  }
  setSpacing(editor,spaces);
  return {pages:page+1,starts};
}
