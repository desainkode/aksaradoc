import { useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {NodeSelection} from "@tiptap/pm/state";
import { ChartColumn, ImagePlus, Camera, Workflow } from "lucide-react";
import { Menu, Tool } from "./Controls";
import { Dialog } from "../Dialog";

import { ShapeGallery } from "./ShapeGallery";

export function picture(editor: Editor, src: string, alt: string, width = 55) {
  if(!editor.isEditable) return;
  const alignment=editor.state.selection.$from.parent.attrs["text-align"];
  const align=["left","center","right"].includes(alignment)?alignment:"center";
  editor.chain().focus().insertContent({type:"picture",attrs:{src,alt,width,align}}).command(({tr})=>{
    // Restrict the selection to the inserted range, even for adjacent copies.
    tr.mapping.maps.at(-1)?.forEach((_a,_b,from,to)=>{
      tr.doc.nodesBetween(from,to,(node,pos)=>{
        if(node.type.name==="picture" && node.attrs.src===src)
          tr.setSelection(NodeSelection.create(tr.doc,pos));
      });
    });
    return true;
  }).run();
}

export function fileInsert(editor: Editor, file: File, image: boolean, report: (message: string) => void) {
  if (image && !/^image\/(png|gif|webp|jpeg)$/.test(file.type)) return report("Choose a PNG, JPEG, GIF or WebP image.");
  const reader = new FileReader();
  reader.onerror = () => report("Unable to read the file.");
  reader.onload = () => {
    if (editor.isDestroyed) return;
    if (image) picture(editor,String(reader.result),file.name);
    else editor.chain().focus().insertContent({type:"attachment",attrs:{filename:file.name,data:reader.result}}).run();
  };
  reader.readAsDataURL(file);
}

export function Drawing({ name, editor, close, source }: {
  name: string; editor: Editor; close: () => void; source?: HTMLCanvasElement;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [rect,setRect] = useState<number[]>([]);
  useLayoutEffect(() => {
    if(source) ref.current?.getContext("2d")?.drawImage(source,0,0);
  },[source]);
  const crop = !!source;
  const box = name === "Draw Text Box";
  return <Dialog title={name} close={close} submit={() => {
    const canvas = ref.current!;
    if (box) {
      if (!rect.length) return;
      editor.chain().focus().insertContent({ type: "textBox", attrs: {
        width: Math.max(10,Math.abs(rect[2]-rect[0])/canvas.width*100),
        height: Math.abs(rect[3]-rect[1])/2,
      },content:[{type:"paragraph"}]}).run();
    } else if (source && rect.length) {
      const [x,y,u,v] = rect;
      const out = document.createElement("canvas");
      out.width = Math.abs(u-x); out.height = Math.abs(v-y);
      if (!out.width || !out.height) return;
      out.getContext("2d")!.drawImage(source,-Math.min(x,u),-Math.min(y,v));
      picture(editor,out.toDataURL(),name);
    } else if (!source) picture(editor,canvas.toDataURL(),name);
    else return;
    close();
  }}>
    <p>{crop || box ? "Drag a rectangle to select the area." : "Draw with the mouse, pen or touch."}</p>
    <canvas ref={ref} width={source?.width || 900} height={source?.height || 380}
      className="bg-white border w-full touch-none cursor-crosshair"
      onPointerDown={e => {
        const c = e.currentTarget, ctx = c.getContext("2d")!;
        c.setPointerCapture(e.pointerId);
        const x = e.nativeEvent.offsetX*c.width/c.clientWidth, y = e.nativeEvent.offsetY*c.height/c.clientHeight;
        setRect([x,y,x,y]); ctx.beginPath(); ctx.moveTo(x,y);
      }}
      onPointerMove={e => {
        const c = e.currentTarget;
        if (!c.hasPointerCapture(e.pointerId) || !rect.length) return;
        const ctx = c.getContext("2d")!;
        const x = e.nativeEvent.offsetX*c.width/c.clientWidth, y = e.nativeEvent.offsetY*c.height/c.clientHeight;
        ctx.lineWidth = 4; ctx.strokeStyle = "#185abd";
        if (box || source) {
          ctx.clearRect(0,0,c.width,c.height);
          if (source) ctx.drawImage(source,0,0);
          ctx.strokeRect(rect[0],rect[1],x-rect[0],y-rect[1]);
          setRect([rect[0],rect[1],x,y]);
        } else { ctx.lineTo(x,y); ctx.stroke(); }
      }} />

    <button type="button" onClick={() => {
      const c = ref.current!, ctx = c.getContext("2d")!;
      ctx.clearRect(0,0,c.width,c.height); if (source) ctx.drawImage(source,0,0); setRect([]);
    }}>Clear</button>
  </Dialog>;
}

export function Illustrations({ editor }: { editor: Editor }) {
  const [modal, open] = useState("");
  const [warning, report] = useState("");
  const [source,setSource] = useState<HTMLCanvasElement>();
  const file = useRef<HTMLInputElement>(null);
  function close() { open(""); setSource(undefined); report(""); }
  async function capture(clip: boolean) {
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      const video = document.createElement("video"); video.srcObject = stream; await video.play();
      const c = document.createElement("canvas"); c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext("2d")!.drawImage(video,0,0);
      if (clip) { setSource(c); open("Screen Clipping"); }
      else picture(editor,c.toDataURL(),"Screenshot",100);
    } catch { report("Screen capture was cancelled or unavailable."); }
    finally { stream?.getTracks().forEach(track => track.stop()); }
  }
  return <>
    <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
      const f = e.target.files?.[0]; if(f) fileInsert(editor,f,true,report); e.target.value = "";
    }} />
    <Menu label="Pictures" icon={<ImagePlus />}>
      <button type="button" onClick={() => file.current?.click()}>This Device…</button>
      <button type="button" onClick={() => open("New Drawing Canvas")}>New Drawing Canvas</button>
    </Menu>
    <ShapeGallery editor={editor} canvas={()=>open("New Drawing Canvas")}/>
    <Tool label="SmartArt" onClick={()=>open("SmartArt")}><Workflow /></Tool>
    <Tool label="Chart" onClick={()=>open("Chart")}><ChartColumn /></Tool>
    <Menu label="Screenshot" icon={<Camera />}>
      <button type="button" onClick={()=>capture(false)}>Available Windows…</button>
      <button type="button" onClick={()=>capture(true)}>Screen Clipping…</button>
    </Menu>
    {warning && !modal && <button type="button" onClick={close}>{warning}</button>}
    {modal && (modal==="Chart" || modal==="SmartArt" ? <Dialog title={modal} close={close} submit={data=>{
      const items = String(data.get("items")).split(",").map(s=>s.trim()).filter(Boolean);
      const chart = modal==="Chart";
      const values = items.map(Number);
      if (!items.length || items.length>12 || (chart && values.some(n=>!Number.isFinite(n)||n<0))) return report("Enter 1–12 items. Use positive numbers for charts.");
      const c = document.createElement("canvas"); c.width = 1000; c.height = chart ? 420 : 180;
      const ctx = c.getContext("2d")!, step = c.width/items.length;
      ctx.font = "26px Segoe UI"; ctx.textAlign = "center";
      items.forEach((item,i)=>{
        const x = step*i, height = chart ? values[i]/Math.max(1,...values)*340 : 100;
        ctx.fillStyle = i%2 ? "#247d81" : "#185abd";
        ctx.fillRect(x+step*.1,chart?390-height:40,step*.8,height);
        ctx.fillStyle = chart ? "#203864" : "white";
        ctx.fillText(item,x+step/2,chart?370-height:100,step*.75);
        if(!chart && i) { ctx.fillStyle="#185abd";ctx.fillText("→",x,98,step*.18); }
      });
      picture(editor,c.toDataURL(),modal+": "+items.join(", "),90);close();
    }}>
      <label>{modal==="Chart"?"Values":"Steps"}<input name="items" required defaultValue={modal==="Chart"?"15, 35, 20, 50":"Plan, Design, Review"} /></label>
      {warning && <p role="alert">{warning}</p>}
    </Dialog> : <Drawing name={modal} source={source} close={close} editor={editor} />)}
  </>;
}

