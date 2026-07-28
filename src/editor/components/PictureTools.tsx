import {useLayoutEffect,useRef,useState,type PointerEvent} from "react";
import {useEditorState,type Editor} from "@tiptap/react";
import {AlignLeft,AlignCenter,AlignRight,RotateCw,RotateCcw,WrapText,Image as Photo} from "lucide-react";
import {alignPicture,patchPicture,percent,pictureSize,selectedPicture} from "../pictures";
import {useWorkspace} from "../workspace";
import {useControls} from "../control";
import {pictureFilters} from "../documentNodes";
import {PictureEdits} from "./PictureEdits";
import {Palette} from "./dropdowns/Palette";
import {RibbonGroup} from "./RibbonGroup";
import {Tool,Menu} from "./dropdowns/Controls";

const cm=96/2.54;
const round=(n:number)=>Math.round(n*100)/100;
const dirs=["nw","n","ne","e","se","s","sw","w"];
const alignments=["left","center","right"];
function WrapOptions({editor}:{editor:Editor}) {
  return <>{[["none","Top and Bottom"],["left","Float Left"],["right","Float Right"]].map(([wrap,label])=>
    <button type="button" key={wrap} onClick={()=>patchPicture(editor,wrap==="none"?{wrap}:{wrap,align:wrap,x:0})}>{label}</button>)}</>;
}

export function PictureFormatTab({editor}:{editor:Editor}) {
  useEditorState({editor,selector:s=>s.transactionNumber});
  const selected=selectedPicture(editor);
  const img=selected && editor.view.nodeDOM(selected.from);
  const [size,setSize]=useState({width:0,height:0,available:1});
  useLayoutEffect(()=>{
    if(!(img instanceof HTMLImageElement))return;
    const sync=()=>setSize(pictureSize(img));
    const observer=new ResizeObserver(sync);
    observer.observe(img);
    img.addEventListener("load",sync);
    sync();
    return ()=>{observer.disconnect();img.removeEventListener("load",sync);};
  },[img]);
  if(!selected)return null;
  const a=selected.node.attrs;
  const patch=(attrs:Record<string,unknown>)=>patchPicture(editor,attrs);
  const width=percent(size.width?size.width*100/size.available:Number(a.width)||55);
  function border(value:string) {
    const style=document.createElement("span").style;
    style.cssText=a.extraStyle||"";
    style.border=value;
    return style.cssText||null;
  }
  const reset={src:a.brushSource||a.pictureBase||a.src,brushSource:null,brushState:null,sideCrop:null,pictureBase:null,cropShape:null,projection:null,transparentColor:null,angle:0,wrap:"none",align:"center",x:0,y:0,layer:0,photoEffect:null,extraStyle:border("")};
  function dimension(name:"Width"|"Height"){
    const pixels=name==="Width"?size.width:size.height;
    const value=round(pixels/cm);
    return <label>{name}<input key={name+value} type="number" step="0.01" min="0.01" aria-label={"Picture "+name+" (cm)"}
      disabled={!pixels} defaultValue={value} onKeyDown={e=>{
        if(e.key==="Escape") e.currentTarget.value=String(value);
        if(e.key==="Enter"||e.key==="Escape") e.currentTarget.blur();
      }} onBlur={e=>{
        const n=e.currentTarget.valueAsNumber;
        e.currentTarget.value=String(value);
        if(n>0 && n!==value)patch({width:percent(width*n*cm/pixels)});
      }}/>cm</label>;
  }
  return <div className="doc-tools picture-tools">
    <PictureEdits editor={editor} selected={selected}/>
    <RibbonGroup label="Adjust">
      <div className="tool-stack">
        {Object.entries({"Corrections":["Brighten","Darken","High Contrast"],"Color":["Black and White","Sepia","Vivid"],"Picture Effects":["Shadow","Soft","Negative"]}).map(([name,choices])=>
          <Menu key={name} label={name} icon={name}>
            {choices.map(value=><button key={value} type="button" onClick={()=>patch({photoEffect:value})}>
              <img alt="" src={a.src} style={{width:44,height:28,objectFit:"contain",filter:pictureFilters[value as keyof typeof pictureFilters]}}/>{value}</button>)}
            <button type="button" onClick={()=>patch({photoEffect:null})}>No Effect</button>
          </Menu>)}
      </div>
      <Menu label="Reset Picture" icon={<><Photo/>Reset Picture</>}>
        <button type="button" onClick={()=>patch(reset)}>Reset Picture</button>
        <button type="button" onClick={()=>patch({...reset,width:55})}>Reset Picture &amp; Size</button>
      </Menu>
    </RibbonGroup>
    <RibbonGroup label="Picture Styles">
      {["none","2px solid #185abd","4px double #333","2px dashed #555"].map((value,i)=>
        <Tool key={value} label={["Plain picture","Blue frame","Double frame","Dashed frame"][i]}
          onClick={()=>patch({extraStyle:border(value)})}>
          <img src={a.src} alt="" style={{width:46,height:33,objectFit:"cover",border:value}}/>
        </Tool>)}
      <Menu label="Picture Border" icon="Picture Border">
        <Palette choose={color=>patch({extraStyle:border("2px solid "+color)})}/>
        <button type="button" onClick={()=>patch({extraStyle:border("")})}>No Outline</button>
      </Menu>
    </RibbonGroup>
    <RibbonGroup label="Position">
      {[AlignLeft,AlignCenter,AlignRight].map((Icon,i)=><Tool key={i} label={["Picture Left","Picture Center","Picture Right"][i]}
        active={a.align===alignments[i]} onClick={()=>alignPicture(editor,alignments[i])}><Icon/>{["Left","Center","Right"][i]}</Tool>)}
    </RibbonGroup>
    <RibbonGroup label="Arrange">
      <Menu label="Wrap Text" icon={<><WrapText/>Wrap Text</>}><WrapOptions editor={editor}/></Menu>
      <Tool label="Rotate Left 90°" onClick={()=>patch({angle:(Number(a.angle)+270)%360})}><RotateCcw/></Tool>
      <Tool label="Rotate Right 90°" onClick={()=>patch({angle:(Number(a.angle)+90)%360})}><RotateCw/></Tool>
    </RibbonGroup>
    <RibbonGroup label="Size">
      <div className="tool-stack" title="Aspect ratio locked">{dimension("Height")}{dimension("Width")}</div>
      <div className="tool-stack">
        <output>{width}%</output>
        <input aria-label="Picture width percent" type="range" min="1" max="100" step="1" value={width}
          onChange={e=>patch({width:e.currentTarget.valueAsNumber})}/>
      </div>
    </RibbonGroup>
  </div>;
}

type Frame={left:number;top:number;width:number;height:number;angle:number;available:number};
export function PictureLayer({editor,scale}:{editor:Editor;scale:number}) {
  const {settings,readOnly}=useWorkspace();
  const {options}=useControls();
  const locked=readOnly||settings.mode==="Read Mode"||options.features?.images===false;
  const root=useRef<HTMLDivElement>(null);
  const [box,setBox]=useState<Frame|null>(null);
  const [preview,setPreview]=useState<Frame|null>(null);
  const stop=useRef(()=>{});
  useLayoutEffect(()=>{
    if(locked||editor.isDestroyed){setBox(null);return;}
    let frame=0;
    let image:HTMLImageElement|null=null;
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);}
    const observer=new ResizeObserver(schedule);
    const surface=root.current!.parentElement!;
    observer.observe(surface);
    function measure(){
      if(editor.isDestroyed)return;
      const selected=selectedPicture(editor);
      const el=selected && editor.view.nodeDOM(selected.from);
      if(image!==el){
        if(image)observer.unobserve(image);
        image=el instanceof HTMLImageElement?el:null;
        if(image)observer.observe(image);
      }
      if(!selected||!image||!surface.contains(image)){setBox(null);return;}
      const rect=image.getBoundingClientRect(),origin=surface.getBoundingClientRect();
      const size=pictureSize(image);
      setBox({...size,angle:Number(selected.node.attrs.angle)||0,
        left:(rect.left+rect.width/2-origin.left)/scale-size.width/2,
        top:(rect.top+rect.height/2-origin.top)/scale-size.height/2});
    }
    editor.on("transaction",schedule);
    surface.addEventListener("load",schedule,true);
    schedule();
    return ()=>{
      stop.current();observer.disconnect();cancelAnimationFrame(frame);
      editor.off("transaction",schedule);surface.removeEventListener("load",schedule,true);
    };
  },[editor,locked,scale,settings.margins,settings.paper,settings.landscape,settings.columns]);
  function drag(event:PointerEvent<HTMLButtonElement>,dir:string,start:Frame){
    const selected=selectedPicture(editor);
    if(!selected||!editor.isEditable||event.button!==0||!start.width||!start.height)return;
    event.preventDefault();event.stopPropagation();
    stop.current();
    const pointer=event.pointerId,x=event.clientX,y=event.clientY;
    const rect=event.currentTarget.parentElement!.getBoundingClientRect();
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    const angle=start.angle*Math.PI/180;
    let next=start;
    function move(ev:globalThis.PointerEvent){
      if(ev.pointerId!==pointer)return;
      const dx=(ev.clientX-x)/scale,dy=(ev.clientY-y)/scale;
      if(dir==="rotate"){
        const delta=Math.atan2(ev.clientY-cy,ev.clientX-cx)-Math.atan2(y-cy,x-cx);
        const step=ev.shiftKey?15:1;
        next={...start,angle:(Math.round((start.angle+delta*180/Math.PI)/step)*step+720)%360};
      }else{
        const horizontal=(dx*Math.cos(angle)+dy*Math.sin(angle))*(dir.includes("w")?-1:1);
        const vertical=(dy*Math.cos(angle)-dx*Math.sin(angle))*(dir.includes("n")?-1:1);
        const w=/[we]/.test(dir)?start.width:0,h=/[ns]/.test(dir)?start.height:0;
        const ratio=1+(horizontal*w+vertical*h)/(w*w+h*h);
        const width=percent(start.width*ratio/start.available*100)*start.available/100;
        const align=selected!.node.attrs.align;
        const left=start.left+(start.width-width)*(align==="left"?0:align==="right"?1:.5);
        next={...start,width,left,height:width*start.height/start.width};
      }
      setPreview(next);
    }
    function cancel(){
      window.removeEventListener("pointermove",move);
      window.removeEventListener("pointerup",end);
      window.removeEventListener("pointercancel",cancel);
      window.removeEventListener("blur",cancel);
      window.removeEventListener("keydown",escape,true);
      setPreview(null);stop.current=()=>{};
    }
    function escape(e:KeyboardEvent){if(e.key==="Escape")cancel();}
    function end(ev:globalThis.PointerEvent){
      if(ev.pointerId!==pointer)return;
      cancel();
      if(editor.isDestroyed||next===start||selectedPicture(editor)?.node!==selected?.node)return;
      patchPicture(editor,dir==="rotate"?{angle:next.angle}:{width:percent(next.width*100/start.available)});
    }
    stop.current=cancel;
    window.addEventListener("pointermove",move);
    window.addEventListener("pointerup",end);
    window.addEventListener("pointercancel",cancel);
    window.addEventListener("blur",cancel);
    window.addEventListener("keydown",escape,true);
  }
  const b=preview??box;
  return <div ref={root} className="shape-layer picture-layer">
    {!locked && b && b.width>0 && <>
      <div className="shape-selection" style={{left:b.left,top:b.top,width:b.width,height:b.height,transform:"rotate("+b.angle+"deg)"}}>
        <div className="picture-crop-host" data-scale={scale} data-angle={b.angle}/>
        {preview && <output>{round(b.width/cm)} × {round(b.height/cm)} cm · {b.angle}°</output>}
        {dirs.map(dir=><button key={dir} type="button" className="shape-handle" aria-label={"Resize picture "+dir}
          style={{left:dir.includes("w")?0:dir.includes("e")?"100%":"50%",top:dir.includes("n")?0:dir.includes("s")?"100%":"50%",cursor:dir+"-resize"}}
          onPointerDown={e=>drag(e,dir,b)}/>)}
        <button type="button" className="shape-turn" aria-label="Rotate picture" onPointerDown={e=>drag(e,"rotate",b)}><RotateCw size={14}/></button>
      </div>
      <div className="shape-options" style={{left:b.left+b.width+8,top:b.top}}>
        <Menu label="Picture layout options" icon={<WrapText size={15}/>}><WrapOptions editor={editor}/></Menu>
      </div>
    </>}
  </div>;
}
