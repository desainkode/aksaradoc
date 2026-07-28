import {useLayoutEffect,useRef,useState,type PointerEvent} from "react";
import type {Editor} from "@tiptap/react";
import type {NodeSelection} from "@tiptap/pm/state";
import {Box,Crop as CropIcon,Scissors} from "lucide-react";
import {useControls} from "../control";
import {resource} from "../fidelity";
import {patchPicture,selectedPicture} from "../pictures";
import {camera,validKey,keyColor,crops,projections,decodePicture,renderPicture,removeColor,type Crop,type Projection} from "../pictureEffects";
import {readBrush,sides,type Stroke} from "../pictureEditsData";
import {FreeCrop,RatioChoices} from "./FreeCrop";
import type {CropAction} from "../cropGeometry";
import {Dialog} from "./Dialog";
import {RibbonGroup} from "./RibbonGroup";
import {Tool,Menu} from "./dropdowns/Controls";

export function PictureEdits({editor,selected}:{editor:Editor;selected:NodeSelection}) {
  const {options}=useControls();
  const [cropping,crop]=useState<{input:HTMLCanvasElement;host:HTMLElement;action?:CropAction}|null>(null);
  const [custom,setCustom]=useState<HTMLCanvasElement|null>(null);
  const [source,setSource]=useState<HTMLCanvasElement|null>(null);
  const [error,setError]=useState("");
  const request=useRef(0);
  const a=selected.node.attrs,base=a.pictureBase||a.src;
  useLayoutEffect(()=>{crop(null);setSource(null);setCustom(null);return ()=>{request.current++}},[selected.node]);
  function withSource(action:(input:HTMLCanvasElement)=>void,clean?:HTMLCanvasElement,src=base){
    const id=++request.current;
    const current=()=>id===request.current&&!editor.isDestroyed&&selectedPicture(editor)?.node===selected.node;
    async function run(){
      const input=clean||await decodePicture(src);
      if(current())action(input);
    }
    run().catch(e=>{if(current())setError(e.message)});
  }
  function apply(cropShape:Crop|null,projection:Projection|null,clean?:HTMLCanvasElement,transparentColor=a.transparentColor,brushState=a.brushState,sideCrop=a.sideCrop,prepared?:HTMLCanvasElement,scale=1){
    withSource(input=>{
      const editing=clean===source;
      const original=clean&&!editing?clean.toDataURL():editing?a.brushSource||base:base;
      const brushSource=brushState?a.brushSource||base:null;
      if(sideCrop&&!sides(sideCrop))throw Error("This crop exceeds the DOCX coordinate range. Choose a less extreme frame.");
      const pictureBase=cropShape||projection||transparentColor||sideCrop?original:null;
      const src=pictureBase?renderPicture(input,cropShape,projection,transparentColor,sideCrop).toDataURL():original;
      if(!resource(src,options)||!resource(original,options))
        throw Error("The edited PNG exceeds the document image policy. Try a smaller image.");
      if(brushState&&!readBrush(brushState))throw Error("Too many brush marks. Undo a stroke or turn off editable brush history.");
      const patch={src,pictureBase,cropShape,projection,transparentColor,brushSource,brushState,sideCrop};
      if(JSON.stringify(patch).length>(options.resources?.maxDocumentSize??32*1024*1024))
        throw Error("This image exceeds the document size limit. Try a smaller image.");
      const visible=(value:unknown)=>{
        const box=sides(value);
        return box?100000-box.l-box.r:100000;
      };
      const width=Math.min(100,Math.max(1,Math.round(100*(Number(a.width)||55)*scale*visible(sideCrop)/visible(a.sideCrop))/100));
      patchPicture(editor,sideCrop===a.sideCrop&&scale===1?patch:{...patch,width});
      setSource(null);
    },prepared??clean);
  }
  function startCrop(action?:CropAction){
    withSource(input=>{
      const host=editor.view.dom.closest(".sheet-surface")?.querySelector<HTMLElement>(".picture-crop-host");
      if(host)crop({input,host,action});
    });
  }
  return <>
    {cropping?<FreeCrop action={cropping.action} aspect={cropping.input.width/cropping.input.height} src={base} value={a.sideCrop} host={cropping.host} close={()=>crop(null)} keep={(v,scale)=>{
      crop(null);
      if(v!==a.sideCrop||scale!==1)apply(a.cropShape,a.projection,undefined,a.transparentColor,a.brushState,v,cropping.input,scale);
    }}/>:
    <RibbonGroup label="Picture editing">
      <div className="tool-stack">
        <Tool label="Remove Background" onClick={()=>withSource(setSource,undefined,a.brushSource||base)}><Scissors/>Remove Background</Tool>
        <div className="crop-buttons">
        <Tool label="Crop" onClick={()=>startCrop()}><CropIcon/>Crop</Tool>
        <Menu label="Crop options" wide>
          <button type="button" onClick={()=>startCrop()}>Crop</button>
          <details><summary>Aspect Ratio</summary><RatioChoices choose={startCrop}/></details>
          <button type="button" onClick={()=>startCrop("Fill")}>Fill</button>
          <button type="button" onClick={()=>startCrop("Fit")}>Fit</button>
        </Menu>
        <Menu label="Crop to Shape" icon={<>Shape</>}>
          <div className="picture-presets">
            {(Object.keys(crops) as Crop[]).map(name=><button type="button" key={name}
              aria-pressed={a.cropShape===name} onClick={()=>apply(name,a.projection)}>
              <img src={base} alt="" style={{clipPath:crops[name]}}/>{name}</button>)}
          </div>
          <button type="button" onClick={()=>apply(null,a.projection,undefined,a.transparentColor,a.brushState,null)}>No Crop</button>
          {a.sideCrop&&<button type="button" onClick={()=>apply(a.cropShape,a.projection,undefined,a.transparentColor,a.brushState,null)}>Reset side crop</button>}
        </Menu>
        </div>
        <Menu wide label="3-D Rotation" icon={<><Box/>3-D Rotation</>}>
          <div className="picture-presets">
            {(Object.keys(projections) as (keyof typeof projections)[]).map(name=>{
              const [y,x]=projections[name];
              return <button type="button" key={name} aria-pressed={a.projection===name}
                onClick={()=>apply(a.cropShape,name)}>
                <img src={base} alt="" style={{transform:"perspective(85px) rotateX("+x+"deg) rotateY("+y+"deg)",boxShadow:"0 3px #38475a"}}/>{name}</button>;
            })}
          </div>
          <button type="button" onClick={()=>withSource(setCustom)}>Custom 3-D Rotation</button>
          <button type="button" onClick={()=>apply(a.cropShape,null)}>No 3-D</button>
        </Menu>
      </div>
    </RibbonGroup>}
    {custom&&<Rotation source={custom} attrs={a} close={()=>setCustom(null)} keep={v=>{setCustom(null);apply(a.cropShape,v)}}/>}
    {source&&<Background source={source} initial={a.transparentColor} history={a.brushState} close={()=>setSource(null)}
      keep={(canvas,key,state)=>apply(a.cropShape,a.projection,canvas||source,key,state)}/>}
    {error&&<Dialog title="Picture editing" close={()=>setError("")} action="OK" submit={()=>setError("")}>{error}</Dialog>}
  </>;
}

function Rotation({source,attrs,close,keep}:{source:HTMLCanvasElement;attrs:NodeSelection["node"]["attrs"];close:()=>void;keep:(v:Projection)=>void}){
  const [values,setValues]=useState(camera(attrs.projection)??{x:15,y:25,depth:4});
  const view:Projection=`custom:${values.y},${values.x},${values.depth}`;
  const preview=useRef<HTMLCanvasElement>(null);
  useLayoutEffect(()=>{
    const c=preview.current!,k=Math.min(1,440/source.width,220/source.height);
    c.width=Math.max(1,source.width*k);c.height=Math.max(1,source.height*k);
    const ctx=c.getContext("2d")!;
    ctx.drawImage(source,0,0,c.width,c.height);
    const result=renderPicture(c,attrs.cropShape,`custom:${values.y},${values.x},${Math.round(values.depth*k)}`,attrs.transparentColor,attrs.sideCrop);
    ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(result,0,0);
  },[values,source,attrs]);
  return <Dialog title="Custom 3-D Rotation" close={close} action="Apply" submit={()=>keep(view)}>
    <div className="picture-preview"><canvas ref={preview}/></div>
    {(["y","x","depth"] as const).map(key=><label key={key}>{key==="depth"?"Depth":key==="y"?"X rotation":"Y rotation"}
      <input type="range" min={key==="depth"?0:-80} max={key==="depth"?48:80} value={values[key]}
        onChange={e=>setValues({...values,[key]:e.target.valueAsNumber})}/>{values[key]}{key==="depth"?" pt":"°"}</label>)}
  </Dialog>;
}

function Background({source,initial,history,close,keep}:{source:HTMLCanvasElement;initial?:string;history?:string;close:()=>void;keep:(el:HTMLCanvasElement|undefined,key:string|null,state:string|null)=>void}){
  const [saved]=useState(()=>{
    const value=readBrush(history);
    return value?.w===source.width&&value.h===source.height?value:null;
  });
  const [editable,setEditable]=useState(true);
  const [guideEdges,setGuideEdges]=useState(saved?.guideEdges!==false);
  const [auto,setAuto]=useState(saved?.auto??true);
  const [softness,setSoftness]=useState(saved?.softness??20);
  const [exact,setExact]=useState(validKey(initial));
  const [color,setColor]=useState(()=>validKey(initial)?initial:sample(0,0));
  function sample(x:number,y:number){
    return Array.from(source.getContext("2d")!.getImageData(x,y,1,1).data.slice(0,3),v=>v.toString(16).padStart(2,"0")).join("");
  }
  const {width:w,height:h}=source;
  const preview=useRef<HTMLCanvasElement>(null);
  const [tolerance,setTolerance]=useState(saved?.tolerance??32);
  const [all,setAll]=useState(saved?.all??false);
  const [seed,setSeed]=useState(saved?.seed??0);
  const [mode,setMode]=useState("Sample");
  const [size,setSize]=useState(saved?.size??24);
  const [empty,setEmpty]=useState(false);
  const strokes=useRef<Stroke[]>(saved?.strokes??[]);
  const redo=useRef<Stroke[]>([]);
  function paint({points,radius,keep}:Stroke,start=0){
    const ctx=preview.current!.getContext("2d")!;
    ctx.save();
    ctx.beginPath();
    for(let i=start;i<points.length;i++){
      const {x,y}=points[i],prev=points[i-1]||points[i];
      const dx=x-prev.x,dy=y-prev.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/radius*2));
      for(let j=1;j<=steps;j++){
        const cx=prev.x+dx*j/steps,cy=prev.y+dy*j/steps;
        ctx.moveTo(cx+radius,cy);ctx.arc(cx,cy,radius,0,2*Math.PI);
      }
    }
    ctx.clip();
    ctx.clearRect(0,0,w,h);
    if(keep)ctx.drawImage(source,0,0);
    ctx.restore();
  }
  function redraw(){
    const ctx=preview.current!.getContext("2d",{willReadFrequently:true})!;
    const data=source.getContext("2d")!.getImageData(0,0,w,h);
    if(!exact)removeColor(data.data,w,seed,tolerance,all,softness,auto);
    ctx.putImageData(data,0,0);
    if(exact)keyColor(preview.current!,color);
    else {
      strokes.current.forEach(s=>paint(s));
      if(saved?.marquee){
        const {l,t,r,b}=saved.marquee;
        ctx.clearRect(0,0,w,h*t/100000);ctx.clearRect(0,h*b/100000,w,h);
        ctx.clearRect(0,0,w*l/100000,h);ctx.clearRect(w*r/100000,0,w,h);
      }
    }
    setEmpty(false);
  }
  useLayoutEffect(redraw,[seed,tolerance,all,source,auto,softness,exact,color]);
  function mark(e:PointerEvent<HTMLCanvasElement>){
    const el=e.currentTarget,r=el.getBoundingClientRect();
    const x=Math.min(w-1,Math.max(0,Math.floor((e.clientX-r.left)*w/r.width)));
    const y=Math.min(h-1,Math.max(0,Math.floor((e.clientY-r.top)*h/r.height)));
    if(exact||mode==="Sample"){setColor(sample(x,y));setAuto(false);setSeed(y*w+x);return;}
    if(e.type==="pointerdown"){
      el.setPointerCapture(e.pointerId);
      redo.current=[];
      strokes.current.push({points:[],radius:Math.min(8192,size*w/r.width/2),keep:mode==="Keep"});
    }
    const stroke=strokes.current.at(-1);
    if(!stroke)return;
    stroke.points.push({x,y});
    paint(stroke,stroke.points.length-1);
    setEmpty(false);
  }
  return <Dialog title="Remove Background" close={close} action="Keep Changes" submit={()=>{
    const el=preview.current!;
    const pixels=el.getContext("2d")!.getImageData(0,0,w,h).data;
    if(!pixels.some((v,i)=>i%4===3&&v>0)){setEmpty(true);return;}
    if(exact)keep(undefined,color,null);
    else keep(el,null,editable?JSON.stringify({w,h,guideEdges,marquee:saved?.marquee,size,auto,softness,tolerance,all,seed,strokes:strokes.current}):null);
  }}>
    <div>{exact?"Select a color to make transparent.":"Click to sample a color or brush over areas to keep or remove."}</div>
    <div className="picture-preview">
      <canvas width={w} height={h} ref={preview} onPointerDown={mark}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))mark(e)}}/>
    </div>
    <label><input type="checkbox" checked={exact} onChange={e=>setExact(e.target.checked)}/>Editable transparent color (Word)</label>
    {exact?<><div>Matching pixels are hidden everywhere. The original image stays in the file.</div>
      <label>Transparent color<input type="color" value={"#"+color} onChange={e=>setColor(e.target.value.slice(1))}/></label>
</>:<>
    <div className="picture-brush">
      {["Sample","Keep","Remove"].map(name=><button key={name} type="button" aria-pressed={mode===name}
        onClick={()=>setMode(name)}>{name}</button>)}
      <button type="button" onClick={()=>{const stroke=strokes.current.pop();if(stroke)redo.current.push(stroke);redraw()}}>Undo brush</button>
      <button type="button" onClick={()=>{const stroke=redo.current.pop();if(stroke)strokes.current.push(stroke);redraw()}}>Redo brush</button>
    </div>
    <label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/>Auto-detect background colors along edges</label>
    <label>Edge softness<input type="range" min="0" max="100" value={softness} onChange={e=>setSoftness(e.target.valueAsNumber)}/>{softness}</label>
    <label>Tolerance<input type="range" min="0" max="160" value={tolerance} onChange={e=>setTolerance(e.target.valueAsNumber)}/>{tolerance}</label>
    <label>Brush size<input type="range" min="3" max="90" value={size} onChange={e=>setSize(e.target.valueAsNumber)}/>{size} px</label>
    <label><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>Remove matching colors everywhere</label>
    <label><input type="checkbox" checked={editable} onChange={e=>setEditable(e.target.checked)}/>Keep original and brush history in file for editing</label>
    {editable&&<label title="Add automatic Keep and Remove marks near edges when exporting DOCX.">
      <input type="checkbox" checked={guideEdges} onChange={e=>setGuideEdges(e.target.checked)}/>Add edge guides for Word</label>}</>}
    {(initial||history)&&<button type="button" onClick={()=>keep(undefined,null,null)}>Restore background</button>}
    {empty&&<div role="alert">The whole image is transparent. Mark an area to keep.</div>}
  </Dialog>;
}
