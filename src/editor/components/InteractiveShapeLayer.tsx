import {useLayoutEffect,useRef,useState,type PointerEvent as ReactPointer} from "react";
import type {Editor} from "@tiptap/react";
import {NodeSelection,Selection} from "@tiptap/pm/state";
import {RotateCw,WrapText} from "lucide-react";
import {cm} from "../tabStops";
import {selectedShape,patchShape,clamp,transform,type Shape} from "../shapes";
import {useWorkspace} from "../workspace";
import {Menu,Choices} from "./dropdowns/Controls";
import {wraps} from "./tabs/ShapeFormatTab";

const handles=["nw","n","ne","e","se","s","sw","w"];
const round=(n:number)=>Math.round(n*100)/100;
type Box={a:Shape;left:number;top:number;pos:number};
export function InteractiveShapeLayer({editor:e,scale}:{editor:Editor;scale:number}){
  const {settings:s,readOnly}=useWorkspace();
  const locked=readOnly || s.mode==="Read Mode";
  const root=useRef<HTMLDivElement>(null);
  const stop=useRef<()=>void>(()=>{});
  const [box,setBox]=useState<Box|null>(null);
  function measure(){
    const surface=root.current?.parentElement;
    if(e.isDestroyed || !surface || locked) return null;
    const a=selectedShape(e),pos=e.state.selection.from;
    if(!a) return null;
    const figure=e.view.nodeDOM(pos) as HTMLElement;
    if(!figure || !surface.contains(figure)) return null;
    const rect=figure.getBoundingClientRect(),origin=surface.getBoundingClientRect();
    return {a,pos,left:(rect.left-origin.left)/scale,top:(rect.top-origin.top)/scale};
  }
  function drag(event:PointerEvent|ReactPointer,kind:string){
    if(event.button!==0 || locked || !e.isEditable) return;
    const start=measure();
    if(!start) return;
    const {a,pos,left,top}=start;
    const face=(e.view.nodeDOM(pos) as HTMLElement).querySelector<HTMLElement>(".ad-shape-face")!;
    const surface=root.current!.parentElement!;
    const original=e.state.doc.nodeAt(pos);
    const x=event.clientX,y=event.clientY;
    const rad=a.angle*Math.PI/180,c=Math.cos(rad),sin=Math.sin(rad);
    const ox=left+(a.x+a.w/2)*cm,oy=top+(a.y+a.h/2)*cm;
    const origin=surface.getBoundingClientRect();
    const initial=Math.atan2(y-origin.top-oy*scale,x-origin.left-ox*scale);
    const sx=kind.includes("w")?-1:kind.includes("e")?1:0;
    const sy=kind.includes("n")?-1:kind.includes("s")?1:0;
    event.preventDefault();
    event.stopPropagation();
    stop.current();
    let next=a;
    function move(ev:PointerEvent){
      if(ev.pointerId!==event.pointerId) return;
      const rect=surface.getBoundingClientRect();
      const dx=(ev.clientX-x+origin.left-rect.left)/scale/cm;
      const dy=(ev.clientY-y+origin.top-rect.top)/scale/cm;
      next={...a};
      if(kind==="move"){
        next.x=round(clamp(a.x+dx,-left/cm,(surface.offsetWidth||100*cm)/cm-left/cm-a.w));
        next.y=round(clamp(a.y+dy,-top/cm,(surface.offsetHeight||100*cm)/cm-top/cm-a.h));
      }else if(kind==="rotate"){
        const angle=Math.atan2(ev.clientY-rect.top-oy*scale,ev.clientX-rect.left-ox*scale);
        const step=ev.shiftKey?15:1;
        next.angle=(Math.round((a.angle+(angle-initial)*180/Math.PI)/step)*step+720)%360;
      }else{
        // Rotate the drag vector back to local coordinates and fix the opposite edge.
        next.w=round(clamp(a.w+sx*(dx*c+dy*sin),.25,100));
        next.h=round(clamp(a.h+sy*(dy*c-dx*sin),.25,100));
        const dw=(next.w-a.w)/2,dh=(next.h-a.h)/2;
        next.x=round(a.x+sx*dw*c-sy*dh*sin-dw);
        next.y=round(a.y+sx*dw*sin+sy*dh*c-dh);
      }
      Object.assign(face.style,{width:next.w+"cm",height:next.h+"cm",transform:transform(next)});
      setBox({left,top,pos,a:next});
    }
    function finish(ev?:PointerEvent){
      if(ev && ev.pointerId!==event.pointerId) return;
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",finish);
      window.removeEventListener("pointercancel",cancel);
      window.removeEventListener("blur",cancel);
      window.removeEventListener("keydown",escape);
      stop.current=()=>{};
      Object.assign(face.style,{width:a.w+"cm",height:a.h+"cm",transform:transform(a)});
      if(ev && next!==a && !e.isDestroyed && e.state.doc.nodeAt(pos)===original){
        const anchor=a.position==="Right"?1:a.position==="Center" && a.wrap!=="Square"?.5:0;
        const patch={x:round(next.x+anchor*(next.w-a.w)),y:next.y,w:next.w,h:next.h,angle:next.angle};
        patchShape(e,patch,pos);
      }
      setBox(measure());
    }
    function cancel(){finish();}
    function escape(ev:KeyboardEvent){if(ev.key==="Escape") cancel();}
    stop.current=cancel;
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerup",finish);
    window.addEventListener("pointercancel",cancel);
    window.addEventListener("blur",cancel);
    window.addEventListener("keydown",escape);
  }
  useLayoutEffect(()=>{
    if(locked){setBox(null);return;}
    let frame=0;
    const body=e.view.dom;
    function sync(){setBox(measure());}
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(sync);}
    function down(ev:PointerEvent){
      const figure=(ev.target as Element).closest("figure[data-ad-shape]");
      if(!figure || ev.ctrlKey || ev.metaKey || ev.button!==0 || !e.isEditable) return;
      const pos=e.view.posAtDOM(figure,0);
      const at=e.state.doc.nodeAt(pos)?.type.name==="shape"?pos:pos-1;
      if(at<0 || e.state.doc.nodeAt(at)?.type.name!=="shape") return;
      e.view.dispatch(e.state.tr.setSelection(NodeSelection.create(e.state.doc,at)));
      e.view.focus();
      drag(ev,"move");
    }
    function keys(ev:KeyboardEvent){
      const a=selectedShape(e);
      if(!a || !e.isEditable) return;
      const pos=e.state.selection.from;
      if(ev.key==="Escape"){
        ev.preventDefault();
        e.view.dispatch(e.state.tr.setSelection(Selection.near(e.state.doc.resolve(pos+1))));
      }else if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(ev.key)){
        ev.preventDefault();ev.stopPropagation();
        const step=ev.shiftKey?1:.1;
        patchShape(e,{x:round(a.x+(ev.key==="ArrowLeft"?-step:ev.key==="ArrowRight"?step:0)),
          y:round(a.y+(ev.key==="ArrowUp"?-step:ev.key==="ArrowDown"?step:0))});
      }
    }
    const obs=new ResizeObserver(schedule);obs.observe(body);
    body.addEventListener("pointerdown",down,true);
    body.addEventListener("keydown",keys,true);
    e.on("transaction",schedule);schedule();
    return ()=>{
      stop.current();obs.disconnect();e.off("transaction",schedule);cancelAnimationFrame(frame);
      body.removeEventListener("pointerdown",down,true);body.removeEventListener("keydown",keys,true);
    };
  },[e,locked,scale,s.margins,s.paper,s.landscape,s.columns,s.mode]);
  const a=box?.a;
  return <div ref={root} className="shape-layer">
    {!locked && box && a && <>
      <div className="shape-selection" style={{left:box.left,top:box.top,width:a.w*cm,height:a.h*cm,transform:transform(a)}}>
        {handles.map(dir=><button key={dir} type="button" aria-label={"Resize "+dir} className="shape-handle"
          style={{left:dir.includes("w")?0:dir.includes("e")?"100%":"50%",top:dir.includes("n")?0:dir.includes("s")?"100%":"50%",cursor:dir+"-resize"}}
          onPointerDown={ev=>drag(ev,dir)}/>)}
        <button type="button" className="shape-turn" aria-label="Rotate Shape" onPointerDown={ev=>drag(ev,"rotate")}><RotateCw size={14}/></button>
      </div>
      <div className="shape-options" style={{left:box.left+(a.x+a.w)*cm+8,top:box.top+a.y*cm}}>
        <Menu label="Layout Options" icon={<WrapText size={15}/>}>
          <Choices values={wraps} choose={wrap=>patchShape(e,{wrap})}/>
        </Menu>
      </div>
    </>}
  </div>;
}
