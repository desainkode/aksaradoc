import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { centimeters, cm, kinds, stops, type Stop } from "../tabStops";
import { tableRuler } from "../tableRuler";
import { useWorkspace } from "../workspace";
import type { Margins } from "../pageSettings";
import { PageSetup } from "./PageSetup";

interface Props {
  vertical?:boolean;
  length:number;
  start:number;
  end:number;
  scale:number;
  count?:number;
  gap?:number;
  mirror?:boolean;
  cell?:{left:number;right:number};
  children?:ReactNode;
  setup?:()=>void;
  add?:(x:number)=>void;
}

export function Rulers({vertical=false,length,start,end,scale,count=1,gap=0,mirror,cell,children,setup,add}:Props) {
  const axis=vertical?"top":"left",size=vertical?"height":"width";
  const extent=length*cm,step=extent+gap;
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useLayoutEffect(()=>()=>clearTimeout(timer.current),[]);
  return <div className={"aksara-ruler "+(vertical?"vertical":"horizontal")}
    style={{[size]:(count*step-gap)*scale}}
    onMouseDown={e=>e.preventDefault()}
    onClick={e=>{
      if(!add || e.detail>1 || (e.target as Element).closest("button")) return;
      const x=(e.clientX-e.currentTarget.getBoundingClientRect().left)/scale;
      clearTimeout(timer.current);
      timer.current=setTimeout(()=>add(x),350);
    }}
    onDoubleClick={e=>{
      if((e.target as Element).closest("button")) return;
      clearTimeout(timer.current);
      setup?.();
    }}>
    {useMemo(()=>Array.from({length:count},(_,page)=>{
      const offset=page*step;
      const flip=mirror;
      const local=cell && cell.left>=offset && cell.left<offset+extent;
      const from=local?cell.left-offset:(flip?end:start)*cm;
      const to=local?cell.right-offset:extent-(flip?start:end)*cm;
      const origin=Math.floor(from*10/cm);
      return <div key={page} aria-hidden="true" className="ruler-scale" style={{
        [axis]:offset*scale,[size]:extent*scale,
        background:`linear-gradient(to ${vertical?"bottom":"right"}, #ced2d8 ${from*scale}px, white ${from*scale}px ${to*scale}px, #ced2d8 ${to*scale}px)`,
      }}>
        {Array.from({length:Math.ceil(length*10)+1},(_,i)=>{
          const mm=i-origin;
          if(scale<0.8 && mm%5) return null;
          const at=(from+mm*cm/10)*scale;
          if(at<3 || at>extent*scale-3) return null;
          const style={[axis]:at};
          return mm%10===0?<span key={i} style={style}>{Math.abs(mm/10)}</span>:
            <i key={i} style={{...style,[vertical?"width":"height"]:mm%5?3:6}}/>;
        })}
      </div>;
    }),[count,step,extent,mirror,cell?.left,cell?.right,start,end,axis,size,scale,vertical,length])}
    {children}
  </div>;
}

type MarkerProps={name:string;shape:string;at:number;scale:number;vertical?:boolean;
  move:(delta:number,outside:boolean)=>void;children?:ReactNode};
function Marker({name,shape,at,scale,vertical,move,children}:MarkerProps) {
  const start=useRef<number|null>(null);
  const [shift,setShift]=useState(0);
  const coord=(e:PointerEvent)=>vertical?e.clientY:e.clientX;
  function cancel(){start.current=null;setShift(0);}
  return <button type="button" className={"ruler-marker "+shape} title={name} aria-label={name}
    style={{[vertical?"top":"left"]:at*scale+shift}}
    onPointerDown={e=>{
      if(e.button!==0) return;
      e.preventDefault();
      start.current=coord(e);
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{if(start.current!==null) setShift(coord(e)-start.current);}}
    onPointerCancel={cancel} onLostPointerCapture={cancel}
    onPointerUp={e=>{
      if(start.current===null) return;
      const rect=e.currentTarget.parentElement!.getBoundingClientRect();
      const outside=e.clientY<rect.top || e.clientY>rect.bottom || e.clientX<rect.left || e.clientX>rect.right;
      const delta=coord(e)-start.current;
      cancel();
      if(delta || outside) move(delta/scale,outside);
    }}
    onKeyDown={e=>{
      const dir=e.key===(vertical?"ArrowDown":"ArrowRight")?1:e.key===(vertical?"ArrowUp":"ArrowLeft")?-1:0;
      if(dir || (shape==="tab-stop" && e.key==="Delete")){
        e.preventDefault();
        move(dir*cm/10,!dir);
      }
    }}>{children}</button>;
}

const round=(n:number)=>Math.round(n*100)/100;
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const css=(n:number)=>round(n)?round(n)+"cm":null;
const symbols=["L","┴","┘"];

export function SheetRulers({editor,width,height,margins:m,scale,pages,gap,side}:{
  editor:Editor|null;width:number;height:number;margins:Margins;scale:number;pages:number;gap:number;side:boolean;
}) {
  const {settings:s,update,readOnly}=useWorkspace();
  const [kind,choose]=useState(0);
  const [setup,open]=useState(false);
  const [cell,setCell]=useState<ReturnType<typeof tableRuler>>();
  const [,refresh]=useState(0);
  useLayoutEffect(()=>{
    if(!editor) {setCell(undefined);return;}
    let frame=0;
    const sync=()=>{
      if(editor.isDestroyed || !editor.view.dom.closest(".sheet-surface")) return;
      setCell(tableRuler(editor,scale));
      refresh(n=>n+1);
    };
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(sync);};
    editor.on("transaction",schedule);
    schedule();
    return ()=>{editor.off("transaction",schedule);cancelAnimationFrame(frame);};
  },[editor,scale,pages,width,height,side,s.margins,s.columnGap,s.columns,s.mirrored]);
  const locked=readOnly || s.mode==="Read Mode" || !editor;
  const block=editor?.state.selection.$from.parent;
  const enabled=!locked && (block?.type.name==="paragraph" || block?.type.name==="heading");
  const attrs=block?.attrs ?? {};
  const flip=s.mirrored && !side && s.page%2===0;
  const offset=side?(s.page-1)*(width*cm+gap):0;
  const from=cell?.left ?? offset+(flip?m.right:m.left)*cm;
  const to=cell?.right ?? offset+(width-(flip?m.left:m.right))*cm;
  const span=(to-from)/cm;
  const left=centimeters(attrs["margin-left"]),right=centimeters(attrs["margin-right"]);
  const indent=centimeters(attrs["text-indent"]);
  const first=left+indent;
  const tabs=stops(attrs.tabStops);
  const state=editor?.state;
  function change(patch:Record<string,string|null>){
    if(!enabled || !editor?.isEditable || editor.state.doc!==state?.doc || !editor.state.selection.eq(state.selection)) return;
    editor.chain().updateAttributes("paragraph",patch).updateAttributes("heading",patch).run();
  }
  function tabAt(x:number,index=-1,remove=false){
    const at=round((x-from)/cm);
    const list=tabs.filter((_,i)=>i!==index);
    if(!remove && at>0 && at<span){
      const stop:Stop={at,kind:tabs[index]?.kind ?? kinds[kind]};
      const same=list.findIndex(t=>Math.abs(t.at-at)<0.05);
      if(same>=0) list[same]=stop;
      else list.push(stop);
    } else if(index<0) return;
    change({tabStops:list.length?JSON.stringify(stops(list)):null});
  }
  const dialog=locked?undefined:()=>open(true);
  const limit=span-right-0.25;
  return <>
    <Rulers length={width} start={m.left} end={m.right} scale={scale} gap={gap} count={side?pages:1}
      mirror={!side && flip} cell={cell} setup={dialog} add={enabled?x=>tabAt(x):undefined}>
      {!locked && cell?.columns.map((edge,i)=><Marker key={i} shape="table-edge" name="Move Table Column"
        at={edge.at} scale={scale} move={edge.resize}/>)}
      {enabled && <>
        <Marker name="First Line Indent" shape="first" at={from+first*cm} scale={scale}
          move={d=>change({"text-indent":css(clamp(first+d/cm,0,limit)-left)})}/>
        <Marker name="Hanging Indent" shape="hanging" at={from+left*cm} scale={scale}
          move={d=>{
            const next=clamp(left+d/cm,0,limit);
            change({"margin-left":css(next),"text-indent":css(first-next)});
          }}/>
        <Marker name="Left Indent" shape="left-indent" at={from+left*cm} scale={scale}
          move={d=>change({"margin-left":css(clamp(left+d/cm,Math.max(0,-indent),limit-Math.max(0,indent)))})}/>
        <Marker name="Right Indent" shape="right-indent" at={to-right*cm} scale={scale}
          move={d=>change({"margin-right":css(clamp(right-d/cm,0,span-Math.max(first,left)-0.25))})}/>
        {tabs.map((t,i)=><Marker key={i} name={t.kind+" Tab Stop"} shape="tab-stop" scale={scale}
          at={from+t.at*cm} move={(d,out)=>tabAt(from+t.at*cm+d,i,out)}>{symbols[kinds.indexOf(t.kind)]}</Marker>)}
      </>}
    </Rulers>
    <Rulers vertical length={height} start={m.top} end={m.bottom} scale={scale} count={side?1:pages} gap={gap} setup={dialog}>
      {!locked && cell?.rows.map((edge,i)=><Marker vertical key={i} shape="table-edge" name="Move Table Row"
        at={edge.at} scale={scale} move={edge.resize}/>)}
    </Rulers>
    <button type="button" className="aksara-corner" disabled={locked} title={kinds[kind]+" Tab Stop"}
      aria-label={"Tab Stop: "+kinds[kind]} onMouseDown={e=>e.preventDefault()}
      onClick={()=>choose((kind+1)%kinds.length)}>{symbols[kind]}</button>
    {setup && !locked && <PageSetup initial="Margins" close={()=>open(false)} remember={lastMargins=>update({lastMargins})}/>}
  </>;
}
