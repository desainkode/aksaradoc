import {useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from "react";
import {sides} from "../pictureEditsData";
import {createPortal} from "react-dom";
import {Check,Undo2,X,Ratio,Maximize,Minimize} from "lucide-react";
import {RibbonGroup} from "./RibbonGroup";
import {Tool,Menu} from "./dropdowns/Controls";
import {full,initialCrop,layoutCrop,moveCrop,resizeLocked,spanX,spanY,type CropAction} from "../cropGeometry";

const empty=full;
type Rect=typeof empty;
const keys=Object.keys(empty) as (keyof Rect)[];
const labels={l:"left",r:"right",t:"top",b:"bottom"};
const opposite={l:"r",r:"l",t:"b",b:"t"} as const;
const pct=(n:number)=>n/1000+"%";

export function RatioChoices({choose,current}:{choose:(r:number)=>void;current?:number}){
  return <>
    <button type="button" onClick={()=>choose(0)}>Freeform</button>
    {Object.entries({Square:["1:1"],Portrait:["2:3","3:4","4:5","5:7","9:16"],Landscape:["3:2","4:3","5:4","7:5","16:9"]}).map(([group,choices])=>
      <div key={group}><h4>{group}</h4>
        <div className="crop-ratios">{choices.map(label=>{
          const [w,h]=label.split(":").map(Number);
          return <button type="button" key={label} aria-pressed={current===w/h} onClick={()=>choose(w/h)}>
            <span style={{width:23*w/Math.max(w,h),height:23*h/Math.max(w,h)}}/>{label}
          </button>;
        })}</div>
      </div>)}
  </>;
}

export function FreeCrop({src,value,close,keep,host,aspect,action}:{aspect:number;action?:CropAction;host:HTMLElement;src:string;value:string|null;close:()=>void;keep:(v:string|null,scale:number)=>void}){
  const original=sides(value)??empty;
  const [state,update]=useState(()=>action?layoutCrop(initialCrop(original),aspect,action):initialCrop(original));
  const {box,scale,x,y,ratio}=state;
  // Trying several presets must not keep shrinking the previous preset.
  const ratioBase=useRef(typeof action==="number"?initialCrop(original):null);
  function set(box:Rect){
    ratioBase.current=null;
    update(s=>({...s,box}));
  }
  function choose(a:CropAction){
    if(typeof a==="number"&&a>0)ratioBase.current??=state;
    else ratioBase.current=null;
    update(layoutCrop(ratioBase.current??state,aspect,a));
  }
  const controls=useRef<HTMLDivElement>(null);
  // Expand the original image around the visible slice, in the same rotated
  // coordinate system as the selection. The document stays untouched until commit.
  const w=spanX(original),h=spanY(original);
  // Make the outer frame cover the union of source and crop. Measuring
  // padding against a subpixel image would amplify CSS rounding errors.
  const pad={l:Math.min(0,box.l),r:Math.min(0,box.r),t:Math.min(0,box.t),b:Math.min(0,box.b)};
  const sx=100000/spanX(pad),sy=100000/spanY(pad);
  const style={width:100*scale*spanX(pad)/w+"%",height:100*scale*spanY(pad)/h+"%",
    left:100*(x+pad.l*scale-original.l)/w+"%",top:100*(y+pad.t*scale-original.t)/h+"%"};
  const sourceStyle={width:100*sx+"%",height:100*sy+"%",left:pct(-pad.l*sx),top:pct(-pad.t*sy)};
  const frame=useRef<HTMLDivElement>(null);
  type Drag={id:number;x:number;y:number;start:Rect;handle:string;angle:number;width:number;height:number};
  const drag=useRef<Drag|null>(null);
  function begin(e:ReactPointerEvent<HTMLElement>,handle:string){
    if(e.button!==0||drag.current||!frame.current)return;
    const size=getComputedStyle(frame.current),scale=Number(host.dataset.scale);
    const width=parseFloat(size.width)*scale*sx,height=parseFloat(size.height)*scale*sy;
    if(!width||!height)return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:box,handle,width,height,angle:Number(host.dataset.angle)*Math.PI/180};
  }
  function move(e:ReactPointerEvent){
    const d=drag.current;
    if(!d||e.pointerId!==d.id)return;
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    const cos=Math.cos(d.angle),sin=Math.sin(d.angle);
    change(d.start,d.handle,(dx*cos+dy*sin)*100000/d.width,(dy*cos-dx*sin)*100000/d.height);
  }
  const commit=()=>keep(keys.some(k=>box[k])?keys.map(k=>box[k]).join(","):null,scale);
  useLayoutEffect(()=>{
    const doc=host.ownerDocument;
    function outside(e:PointerEvent){
      const el=e.target as Element;
      if(e.button!==0||host.contains(el)||controls.current?.contains(el)||el.closest(".aksara-status"))return;
      commit();
    }
    function keydown(e:KeyboardEvent){
      if(controls.current?.querySelector(":popover-open"))return;
      if(e.key!=="Escape"&&e.key!=="Enter")return;
      if(e.key==="Enter"&&controls.current?.contains(e.target as Node))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==="Escape")close();else commit();
    }
    doc.addEventListener("pointerdown",outside,true);
    doc.addEventListener("keydown",keydown,true);
    return ()=>{
      doc.removeEventListener("pointerdown",outside,true);
      doc.removeEventListener("keydown",keydown,true);
    };
  });
  function change(start:Rect,handle:string,x:number,y:number){
    if(handle==="move")return set(moveCrop(start,x,y));
    if(ratio)return set(resizeLocked(start,handle,x,y));
    const next={...start};
    for(const k of keys)if(handle.includes(k)){
      const step=k==="l"?x:k==="r"?-x:k==="t"?y:-y;
      if(step)next[k]=Math.max(Math.min(0,start[k]),Math.min(99000-start[opposite[k]],Math.round(start[k]+step)));
    }
    set(next);
  }
  const right=(box.r-pad.r)*sx,bottom=(box.b-pad.b)*sy;
  const inset={left:pct((box.l-pad.l)*sx),top:pct((box.t-pad.t)*sy),right:pct(right),bottom:pct(bottom)};
  return <>
    <RibbonGroup label="Crop">
      <div className="crop-controls" ref={controls}>
      <div className="tool-stack">
        <Menu label="Aspect Ratio" wide icon={<><Ratio/>Aspect Ratio</>}>
          <RatioChoices choose={choose} current={ratio}/>
        </Menu>
        <Tool label="Fill" onClick={()=>choose("Fill")}><Maximize/>Fill</Tool>
        <Tool label="Fit" onClick={()=>choose("Fit")}><Minimize/>Fit</Tool>
      </div>
      <div className="tool-stack">
        <Tool label="Apply crop" onClick={commit}><Check/>Apply</Tool>
        <Tool label="Reset crop" onClick={()=>{ratioBase.current=null;update(initialCrop(empty))}}><Undo2/>Reset crop</Tool>
        <Tool label="Cancel crop" onClick={close}><X/>Cancel</Tool>
      </div>
      </div>
    </RibbonGroup>
    {createPortal(<div ref={frame} className="crop-frame" style={style} role="group" aria-label="Crop picture"
      onPointerMove={move}
      onPointerCancel={e=>{if(drag.current?.id===e.pointerId)set(drag.current.start)}}
      onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}
      onDoubleClick={e=>{e.stopPropagation();if(!(e.target as Element).closest("button"))commit()}}>
      {keys.some(k=>box[k]<0)&&<div style={inset} className="crop-padding"/>}
      <img style={sourceStyle} src={src} draggable={false} alt="Crop preview"/>
      <div className="crop-shade" style={{clipPath:"polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,"+
        inset.left+" "+inset.top+","+pct(100000-right)+" "+inset.top+","+pct(100000-right)+" "+pct(100000-bottom)+","+
        inset.left+" "+pct(100000-bottom)+","+inset.left+" "+inset.top+")"}}/>
      <div style={inset} className="crop-window" onPointerDown={e=>begin(e,"move")}>
        {["lt","t","rt","r","rb","b","lb","l"].map(handle=>{
          const x=handle.includes("l")?0:handle.includes("r")?100:50;
          const y=handle.includes("t")?0:handle.includes("b")?100:50;
          const direction=handle.replace("l","w").replace("r","e").replace("t","n").replace("b","s").split("").reverse().join("");
          return <button type="button" key={handle} aria-label={"Crop "+keys.filter(k=>handle.includes(k)).map(k=>labels[k]).join(" ")}
            style={{left:x+"%",top:y+"%",cursor:direction+"-resize",width:x===50?24:y===50?6:14,height:y===50?24:x===50?6:14}}
            data-corner={handle.length===2?handle:undefined}
            onPointerDown={e=>begin(e,handle)}
            onKeyDown={e=>{
              if(!e.key.startsWith("Arrow"))return;
              e.preventDefault();
              change(box,handle,e.key==="ArrowLeft"?-1000:e.key==="ArrowRight"?1000:0,e.key==="ArrowUp"?-1000:e.key==="ArrowDown"?1000:0);
            }}/>;
        })}
      </div>
    </div>,host)}
  </>;
}
