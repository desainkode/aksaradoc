import { PageBand } from "./PageBands";
import { useParts } from "../runningParts";
import { LineNumbers } from "./LineNumbers";
import { useLayoutEffect, useRef, useState } from "react";
import { EditorContent, type Editor } from "@tiptap/react";
import { dimensions, useWorkspace } from "../workspace";
import { SheetRulers } from "./Rulers";
import { TableHandles } from "./TableHandles";
import {PictureLayer} from "./PictureTools";
import { InteractiveShapeLayer } from "./InteractiveShapeLayer";
import { layoutTabs } from "../tabStops";
import { flowPages, setSpacing } from "../pagination";
import { columnLayout } from "../columnLayout";
import { renderContents } from "../contents";

const cm = 96 / 2.54;
const gap = 22;

export function PageSheet({ editor }: {editor:Editor|null}) {
  const {settings:s,update}=useWorkspace();
  const parts=useParts();
  const latest=useRef(parts);
  latest.current=parts;
  const editing=parts.editing!=="body";
  const sectionStarts=useRef(s.sectionStarts);
  const { width,height,margins:m }=dimensions(s);
  const [reserve,setReserve]=useState({top:0,bottom:0});
  const sheet=useRef<HTMLDivElement>(null);
  const area=useRef<HTMLDivElement>(null);
  // Precision trackpads send Ctrl+wheel, Safari also has gesture events.
  const zoomState=useRef({zoom:s.zoom,update});
  zoomState.current={zoom:s.zoom,update};
  const anchor=useRef<{x:number;y:number;dx:number;dy:number}|null>(null);
  useLayoutEffect(()=>{
    const el=area.current!;
    let start=0,level=s.zoom,last=0;
    function set(value:number,event:MouseEvent){
      if(!Number.isFinite(value))return;
      level=Math.min(150,Math.max(50,value));
      const {zoom,update}=zoomState.current;
      const next=Math.round(level);
      if(next===zoom||!sheet.current)return;
      const rect=sheet.current.getBoundingClientRect();
      anchor.current={x:event.clientX,y:event.clientY,dx:(event.clientX-rect.left)/zoom,dy:(event.clientY-rect.top)/zoom};
      update({zoom:next,fit:""});
    }
    function wheel(e:WheelEvent){
      if(!e.ctrlKey||e.defaultPrevented)return;
      e.preventDefault();
      if(start)return;
      if(!last||e.timeStamp-last>200)level=zoomState.current.zoom;
      last=e.timeStamp;
      set(level*Math.exp(-e.deltaY*(e.deltaMode===0?0.01:0.1)),e);
    }
    function gesture(e:Event){
      e.preventDefault();
      if(e.type==="gesturestart")start=zoomState.current.zoom;
      else if(e.type==="gestureend"){start=0;last=0}
      else if(start)set(start*(e as Event & {scale:number}).scale,e as MouseEvent);
    }
    const events=["gesturestart","gesturechange","gestureend"];
    el.addEventListener("wheel",wheel,{passive:false});
    events.forEach(k=>el.addEventListener(k,gesture,{passive:false}));
    return ()=>{
      el.removeEventListener("wheel",wheel);
      events.forEach(k=>el.removeEventListener(k,gesture));
    };
  },[]);
  useLayoutEffect(()=>{
    const a=anchor.current;
    if(!a||!sheet.current)return;
    anchor.current=null;
    const rect=sheet.current.getBoundingClientRect();
    area.current!.scrollBy(rect.left+a.dx*s.zoom-a.x,rect.top+a.dy*s.zoom-a.y);
  },[s.zoom]);
  const [size,resize]=useState({width:0,height:0});
  const [measured,measure]=useState({height:0,pages:1});
  const paper=["Print Layout","Read Mode"].includes(s.mode);
  m.top=Math.max(m.top,reserve.top);
  m.bottom=Math.max(m.bottom,reserve.bottom);
  const side=paper && s.movement==="Side to Side";
  const scale=s.zoom/100;
  const gutter=s.ruler && paper ? 20 : 0;
  const w=paper?width*cm:Math.max(200,(size.width-40)/scale);
  const h=paper?height*cm:Math.max(100,(size.height-38)/scale);
  const columns=paper && !side?s.columns:1;

  useLayoutEffect(()=>{
    const obs=new ResizeObserver(([entry])=>resize({width:entry.contentRect.width,height:entry.contentRect.height}));
    obs.observe(area.current!); return ()=>obs.disconnect();
  },[]);
  useLayoutEffect(()=>{
    if(!paper || !s.fit || !size.width) return;
    const x=(size.width-gutter-41)/(w*(s.fit==="Multiple Pages"?2:1)+(s.fit==="Multiple Pages"?gap:0));
    const y=(size.height-gutter-39)/h;
    const zoom=Math.max(50,Math.min(150,Math.floor(100*(s.fit==="Page Width"?x:Math.min(x,y)))));
    if(zoom!==s.zoom) update({zoom});
  },[s.fit,size,gutter,w,h,s.zoom]);

  useLayoutEffect(()=>{
    if(!editor || !sheet.current) return;
    const body=editor.view.dom;
    const surface=sheet.current;
    let frame=0;
    let reveal=false;
    let focusFrame=0;
    let follow=false;
    function layout() {
      if(!editor || editor.isDestroyed || editor.view.composing) return;
      let pages=1;
      layoutTabs(body,scale);
      const pageHeight=h+gap;
      const complex=paper && !side && (columns>1 || !!body.querySelector(":scope > [style*='break-'],:scope > [style*='widows'],:scope > [style*='orphans'],:scope > table:not(.flow-copy),:scope > [data-toc-depth],[data-note-kind]"));
      if(surface.hasAttribute("data-flow")!==complex) {
        surface.toggleAttribute("data-flow",complex);
        setSpacing(editor,[]);
      }
      const flow=complex ? columnLayout(editor,s,latest.current,gap)
        :paper && !side ? flowPages(editor,scale,h,gap,m.top*cm,m.bottom*cm):null;
      if(flow) pages=flow.pages;
      else setSpacing(editor,[]);
      if(!complex) renderContents(body,editor.state.doc);
      const markers=body.querySelectorAll<HTMLElement>(":scope > [data-break]");
      if(!flow) for(const marker of markers) {
        if(marker.style.height) marker.style.removeProperty("height");
      }
      if((s.mirrored && !complex) || body.querySelector("[data-mirrored]")) {
        for(const block of Array.from(body.children) as HTMLElement[]) {
          const flip=s.mirrored && paper && !side && !complex && Math.floor(block.offsetTop/pageHeight)%2===1;
          if(block.hasAttribute("data-mirrored")!==flip) block.toggleAttribute("data-mirrored",flip);
        }
      }
      if(side) {
        pages=Math.max(1,Math.ceil((body.scrollWidth-1)/(w+gap)));
        const origin=surface.getBoundingClientRect().left;
        for(const row of body.querySelectorAll<HTMLElement>("[data-heading]")) {
          const el=editor.view.nodeDOM(Number(row.dataset.heading));
          if(el instanceof HTMLElement) row.querySelector(".toc-number")!.textContent=
            String(1+Math.floor((el.getBoundingClientRect().left-origin)/((w+gap)*scale)));
        }
      }
      if (paper) {
        const starts=flow?.starts ?? Array.from(markers)
          .filter(marker=>["Next Page","Odd Page","Even Page"].includes(marker.dataset.break!))
          .map(marker=>side?2+Math.floor(marker.offsetLeft/(w+gap)):
            1+Math.floor((marker.offsetTop+marker.offsetHeight)/(h+gap)));
        if(starts.join()!==sectionStarts.current.join()) {
          sectionStarts.current=starts;
          update({sectionStarts:starts});
        }
      }
      const total=side?h:complex?pages*pageHeight-gap:Math.max(pages*pageHeight-gap,body.offsetHeight);
      if(reveal || (flow && follow && editor.isFocused)) {
        const manual=reveal;
        follow=false;
        reveal=false;
        cancelAnimationFrame(focusFrame);
        focusFrame=requestAnimationFrame(()=>{
          if(!editor || editor.isDestroyed || !area.current) return;
          const target=editor.view.coordsAtPos(editor.state.selection.from);
          const viewport=area.current.getBoundingClientRect();
          const dy=manual?target.top-viewport.top-95:
            Math.max(0,target.bottom-viewport.bottom+28)+Math.min(0,target.top-viewport.top-42);
          const dx=side?target.left-viewport.left-95:complex?
            Math.max(0,target.right-viewport.right+24)+Math.min(0,target.left-viewport.left-30):0;
          area.current.scrollBy({top:dy,left:dx});
        });
      }
      measure(previous=>previous.height===total && previous.pages===pages?previous:{height:total,pages});
    }
    function onUpdate({transaction}: {transaction: import("@tiptap/pm/state").Transaction}) {
      reveal ||= !!transaction.getMeta("scrollToBreak");
      follow=transaction.docChanged && transaction.selection.empty;
      schedule();
    }
    function schedule(){ cancelAnimationFrame(frame);frame=requestAnimationFrame(layout); }
    const obs=new ResizeObserver(schedule);obs.observe(body);
    body.addEventListener("compositionend",schedule);
    body.addEventListener("load",schedule,true);
    document.fonts.addEventListener("loadingdone",schedule);
    editor.on("update",onUpdate);layout();
    return ()=>{
      body.removeEventListener("compositionend",schedule);
      body.removeEventListener("load",schedule,true);
      document.fonts.removeEventListener("loadingdone",schedule);
      obs.disconnect();cancelAnimationFrame(frame);cancelAnimationFrame(focusFrame);editor.off("update",onUpdate);
    };
  },[editor,paper,side,w,h,scale,columns,m.top,m.bottom,s.columnGap,s.columnStyle,s.vertical,s.lines,s.mode,s.margins,s.mirrored,s.hyphen,
    s.gutter,s.gutterSide,s.number,s.differentFirst,s.differentEven,s.headerEdge,s.footerEdge,
    parts.header.editor?.state.doc,parts.footer.editor?.state.doc,parts.header.linked,parts.footer.linked]);
  const pages=measured.pages;
  function trackPage() {
    const el=area.current!;
    let pos=side?el.scrollLeft+Math.min(el.clientWidth,w*scale)/2:el.scrollTop+Math.min(el.clientHeight,h*scale)/2;
    if(!editing && editor && !editor.isDestroyed && pages>1 && sheet.current) {
      const caret=editor.view.coordsAtPos(editor.state.selection.from);
      const box=el.getBoundingClientRect(), surface=sheet.current.getBoundingClientRect();
      if(caret.top>box.top && caret.top<box.bottom && caret.left>box.left && caret.left<box.right)
        pos=side?caret.left-surface.left:caret.top-surface.top;
    }
    const page=Math.min(pages,Math.max(1,1+Math.floor(pos/((side?w+gap:h+gap)*scale))));
    if(s.page!==page||s.pages!==pages) update({page,pages});
  }
  useLayoutEffect(trackPage,[pages,side,scale]);

  // Reserve space for actual running text, even when the chosen paper margins are narrow.
  useLayoutEffect(()=>{
    if(!paper || !sheet.current) return;
    const bands=Array.from(sheet.current.querySelectorAll<HTMLElement>(".band-content"));
    function measureBands() {
      let top=0, bottom=0;
      for(const band of bands) {
        if(band.dataset.filled!=="true") continue;
        const needed=(band.offsetHeight+5)/cm;
        if(band.parentElement?.dataset.part==="header") top=Math.max(top,s.headerEdge+needed);
        else bottom=Math.max(bottom,s.footerEdge+needed);
      }
      const limit=Math.max(0,(height-1)/2);
      top=Math.min(top,limit);
      bottom=Math.min(bottom,limit);
      setReserve(previous=>previous.top===top && previous.bottom===bottom?previous:{top,bottom});
    }
    const observer=new ResizeObserver(measureBands);
    bands.forEach(node=>observer.observe(node));
    measureBands();
    return ()=>observer.disconnect();
  },[paper,pages,height,editing,parts.page,parts.header.key,parts.footer.key,s.headerEdge,s.footerEdge,s.number,s.differentEven,s.differentFirst,s.sectionStarts]);
  useLayoutEffect(()=>{
    if(!editor || pages<2) return;
    editor.on("selectionUpdate",trackPage);
    return ()=>{editor.off("selectionUpdate",trackPage);};
  },[editor,pages,scale,side,w,h,s.page,editing]);
  const fullWidth=side?pages*(w+gap)-gap:w;
  const fullHeight=Math.max(h,measured.height);
  return <div ref={area} onScroll={trackPage} className="aksara-workspace" data-mode={s.mode}
    style={{gridTemplateColumns:`${gutter}px minmax(18px,1fr) ${fullWidth*scale}px minmax(18px,1fr)`,
      gridTemplateRows:`${gutter}px 18px auto 20px`}}>
    {!!gutter && <SheetRulers editor={parts.active} width={width} height={height}
      margins={m} scale={scale} pages={pages} gap={gap} side={side}/>}
    <div className="aksara-paper" style={{height:fullHeight*scale}}>
      <div ref={sheet} data-editing={editing} data-show-body={parts.showBody}
        onDoubleClick={event=>{
          if(!editing || (event.target as HTMLElement).closest(".page-band")) return;
          const point=editor?.view.posAtCoords({left:event.clientX,top:event.clientY});
          if(point) editor?.commands.setTextSelection(point.pos);
          parts.go("body");
        }} className="sheet-surface" data-lines={s.lines} data-grid={s.grid}
        data-side={side} data-vertical={paper?s.vertical:"Top"} data-columns={columns>1?s.columnStyle:"One"}
        style={{width:fullWidth,height:fullHeight,transformOrigin:"top left",transform:`scale(${scale})`,
          "--sheet-height":h+"px","--sheet-width":w+"px",
          "--page-margin":paper?`${m.top}cm ${m.right}cm ${m.bottom}cm ${m.left}cm`:"24px",
          "--column-count":columns===1&&!side?"auto":columns,"--column-gap":side?(m.left+m.right)*cm+gap+"px":s.columnGap+"cm",
          "--mirror":(m.right-m.left)+"cm",
          "--hyphens":s.hyphen?"auto":"manual",
        } as React.CSSProperties}>
        <EditorContent className="body-host" editor={editor}/>
        {parts.active && <TableHandles editor={parts.active} scale={scale}/>}
        {parts.active && <PictureLayer editor={parts.active} scale={scale}/>}
        {parts.active && <InteractiveShapeLayer editor={parts.active} scale={scale}/>}
        {editor && s.lines && (!editing || parts.showBody) && <LineNumbers editor={editor} surface={sheet} scale={scale}
          key={[s.mode,columns,s.columnStyle,s.columnGap,s.vertical,m.left,m.top,m.right,side].join("-")}/>}
        {paper && Array.from({length:pages},(_,i)=>{
          const pageHeight=!side && i===pages-1?fullHeight-i*(h+gap):h;
          return <div key={i} className="sheet-decoration" style={{width:w,height:pageHeight,
            left:side?i*(w+gap):0,top:side?0:i*(h+gap)}}>
            {!!i && <div className={side?"page-gap horizontal":"page-gap"}/>}
            <PageBand part="header" page={i+1} margin={m.top}/>
            <PageBand part="footer" page={i+1} margin={m.bottom}/>
          </div>;
        })}
      </div>
    </div>
  </div>;
}






