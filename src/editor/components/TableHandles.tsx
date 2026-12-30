import {useLayoutEffect,useState,type PointerEvent} from "react";
import type {Editor} from "@tiptap/react";
import {isInTable,CellSelection,mergeCells} from "@tiptap/pm/tables";
import {TextSelection} from "@tiptap/pm/state";
import {Move} from "lucide-react";
import {useWorkspace} from "../workspace";
import {useTools} from "../tableTools";
import {tableRuler} from "../tableRuler";
import {borders,current,divide,resize,selectCells,sizes} from "../tableCommands";

function relocate(e:Editor,x:number,y:number){
  const r=current(e), {doc,tr}=e.state;
  const point=e.view.posAtCoords({left:x,top:y});
  if(!point) return;
  const p=doc.resolve(point.pos);
  let target=p.pos;
  if(p.depth){
    const el=e.view.nodeDOM(p.before(1)) as HTMLElement;
    const box=el.getBoundingClientRect();
    target=y<box.top+box.height/2?p.before(1):p.after(1);
  }
  const from=r.tableStart-1,to=from+r.table.nodeSize;
  if(target>=from && target<=to) return;
  tr.delete(from,to);
  const at=tr.mapping.map(target);
  tr.insert(at,r.table);
  e.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(at+1))));
}

export function TableHandles({editor:e,scale}:{editor:Editor;scale:number}){
  const tools=useTools();
  const {settings:s,readOnly}=useWorkspace();
  const [geometry,set]=useState<ReturnType<typeof tableRuler>>();
  const locked=readOnly || s.mode==="Read Mode";
  useLayoutEffect(()=>{
    let frame=0;
    function measure(){
      if(e.isDestroyed || !e.view.dom.closest(".sheet-surface")) return;
      set(!locked && isInTable(e.state)?tableRuler(e,scale):undefined);
    }
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
    const obs=new ResizeObserver(schedule);
    obs.observe(e.view.dom);
    e.on("transaction",schedule);
    schedule();
    return ()=>{obs.disconnect();cancelAnimationFrame(frame);e.off("transaction",schedule);};
  },[e,scale,locked,s.margins,s.paper,s.columns,s.landscape]);
  if(locked || !geometry || !isInTable(e.state)) return null;
  const {cells,columns,rows}=geometry;
  const first=cells[0],last=cells[cells.length-1];
  function drag(event:PointerEvent,finish:(dx:number,dy:number,ev:globalThis.PointerEvent)=>void){
    if(event.button!==0) return;
    event.preventDefault();
    const el=event.currentTarget as HTMLElement;
    const {clientX:x,clientY:y,pointerId}=event;
    const doc=e.state.doc;
    el.setPointerCapture(pointerId);
    el.onpointermove=ev=>{
      el.style.translate=(ev.clientX-x)/scale+"px "+(ev.clientY-y)/scale+"px";
    };
    el.onlostpointercapture=()=>{
      el.style.translate="";
      el.onpointermove=el.onpointerup=el.onlostpointercapture=null;
    };
    el.onpointerup=ev=>{
      if(!e.isDestroyed && e.isEditable && e.state.doc===doc && isInTable(e.state))
        finish((ev.clientX-x)/scale,(ev.clientY-y)/scale,ev);
    };
  }
  function paint(pos:number,side:number,dx:number,dy:number){
    e.view.dispatch(e.state.tr.setSelection(TextSelection.near(e.state.doc.resolve(pos+1))));
    const r=current(e);
    if(tools.mode==="Draw Table") return divide(e,Math.abs(dy)>=Math.abs(dx));
    if(tools.mode==="Eraser"){
      const x=side===3?r.left-1:side===1?r.right:r.left;
      const y=side===0?r.top-1:side===2?r.bottom:r.top;
      if(x>=0 && y>=0 && x<r.map.width && y<r.map.height){
        const off=r.map.map[y*r.map.width+x],b=r.map.findCell(off);
        if(side%2?b.top===r.top && b.bottom===r.bottom:b.left===r.left && b.right===r.right){
          e.view.dispatch(e.state.tr.setSelection(CellSelection.create(e.state.doc,pos,r.tableStart+off)));
          if(mergeCells(e.state,e.view.dispatch)) return;
        }
      }
    }
    borders(e,["Top","Right","Bottom","Left"][side]+" Border",tools.mode==="Eraser"?"none":tools.pen,tools.color);
  }
  return <div className="table-handles" contentEditable={false}>
    {cells.map(c=>{
      if(tools.mode) return <div className="table-paint" key={c.pos} title={tools.mode}
        style={{left:c.x,top:c.y,width:c.w,height:c.h}} onPointerDown={event=>{
          const b=event.currentTarget.getBoundingClientRect();
          const d=[event.clientY-b.top,b.right-event.clientX,b.bottom-event.clientY,event.clientX-b.left];
          drag(event,(dx,dy)=>paint(c.pos,d.indexOf(Math.min(...d)),dx,dy));
        }}/>;
      const col=columns.find(v=>v.index===c.right),row=rows.find(v=>v.index===c.bottom);
      return <div key={c.pos}>
        {col && <div title="Resize Column" className="table-col-grip" style={{left:c.x+c.w-3,top:c.y,height:c.h}}
          onPointerDown={ev=>drag(ev,dx=>col.resize(dx))}/>}
        {row && <div title="Resize Row" className="table-row-grip" style={{left:c.x,top:c.y+c.h-3,width:c.w}}
          onPointerDown={ev=>drag(ev,(_,dy)=>row.resize(dy))}/>}
      </div>;
    })}
    <button type="button" title="Move Table" className="table-move" style={{left:first.x-14,top:first.y-14}}
      onPointerDown={ev=>drag(ev,(dx,dy,end)=>{
        if(Math.hypot(dx,dy)<3) selectCells(e,"Table");else relocate(e,end.clientX,end.clientY);
      })}><Move size={12}/></button>
    <button type="button" title="Resize Table" className="table-resize" style={{left:last.x+last.w,top:last.y+last.h}}
      onPointerDown={ev=>drag(ev,(dx,dy)=>{
        const {widths,heights}=sizes(e,scale);
        const stretch=(arr:number[],delta:number,min:number)=>arr.map(n=>Math.max(min,Math.round(n*(1+delta/arr.reduce((a,b)=>a+b,0)))));
        resize(e,stretch(widths,dx,24),stretch(heights,dy,16));
      })}/>
  </div>;
}
