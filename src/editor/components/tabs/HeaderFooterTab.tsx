import { useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Calendar, ImagePlus, Link2, X } from "lucide-react";
import { dimensions, useWorkspace } from "../../workspace";
import { useParts, type Part } from "../../runningParts";

import { RibbonGroup as Group } from "../RibbonGroup";
import { Choices, Menu, Tool } from "../dropdowns/Controls";
import { fileInsert } from "../dropdowns/Illustrations";
import { Dialog } from "../Dialog";

export function HeaderFooterTab() {
  const {settings:s,update}=useWorkspace();
  const parts=useParts();
  const {active:editor,editing,go,page}=parts;
  const [online,setOnline]=useState(false);
  const [message,report]=useState("");
  const file=useRef<HTMLInputElement>(null);
  if(!editor || editing==="body") return null;
  const group=parts[editing];
  const text=(value:string)=>editor.chain().focus().insertContent({type:"text",text:value}).run();
  const field=(field:string)=>editor.chain().focus().insertContent({type:"pageField",attrs:{field}}).run();
  function menu(part:Part) {
    const name=part==="header"?"Header":"Footer";
    return <Menu label={name} icon={name}>
      <button type="button" onClick={()=>go(part)}>Edit {name}</button>
      <button type="button" onClick={()=>{
        parts[part].editor?.commands.clearContent();
        go(part);
      }}>Remove {name}</button>
    </Menu>;
  }
  const position=(part:Part)=>{
    const key=part==="header"?"headerEdge":"footerEdge";
    return <label>{part==="header"?"Header from Top":"Footer from Bottom"}
      <input type="number" min={0} step=".01" max={Math.max(0,dimensions(s).height/2-.6).toFixed(2)}
        value={s[key]} onChange={e=>{
          if(e.target.validity.valid) update({[key]:Number(e.target.value)});
        }}/> cm</label>;
  };
  async function onlinePicture(data:FormData) {
    try {
      const url=new URL(String(data.get("url")));
      if(url.protocol!=="https:") throw new Error();
      const response=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer"});
      if(!response.ok) throw new Error();
      const blob=await response.blob();
      if(!/^image\/(png|jpeg|webp|gif)$/.test(blob.type)) throw new Error();
      fileInsert(editor!,new File([blob],"Online picture",{type:blob.type}),true,report);
      setOnline(false);
    } catch { report("Cannot load this image. Use a direct HTTPS image URL that allows sharing or choose Pictures."); }
  }
  return <div className="doc-tools band-tools">
    <Group label="Header & Footer">
      <div className="tool-stack">
        {menu("header")}{menu("footer")}
        <Menu label="Page Number" icon="Page Number">
          <Choices values={["Top","Bottom","None"]} choose={number=>update({number})}/>
          <button type="button" onClick={()=>field("page")}>Current Position</button>
        </Menu>
      </div>
    </Group>
    <Group label="Insert">
      <div className="tool-stack">
        <Tool label="Date & Time" onClick={()=>text(new Date().toLocaleString())}><Calendar/>Date & Time</Tool>
        <Menu label="Document Info" icon="Document Info">
          <button type="button" onClick={()=>text(s.title)}>Document name</button>
          <button type="button" onClick={()=>field("pages")}>Page count</button>
          <button type="button" onClick={()=>text(s.paper)}>Paper size</button>
        </Menu>
        <Menu label="Quick Parts" icon="Quick Parts">
          <button type="button" onClick={()=>editor.chain().focus().insertContent([
            {type:"text",text:"Page "},{type:"pageField",attrs:{field:"page"}},
            {type:"text",text:" of "},{type:"pageField",attrs:{field:"pages"}},
          ]).run()}>Page X of Y</button>
          <Choices values={["Confidential","Draft","© "+new Date().getFullYear()]} choose={text}/>
        </Menu>
      </div>
      <div className="tool-stack">
        <Tool label="Pictures" onClick={()=>file.current?.click()}><ImagePlus/>Pictures</Tool>
        <Tool label="Online Pictures" onClick={()=>{report("");setOnline(true);}}>Online Pictures</Tool>
        <input type="file" hidden ref={file} accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>{
          const f=e.target.files?.[0]; if(f) fileInsert(editor,f,true,report); e.target.value="";
        }}/>
      </div>
    </Group>
    <Group label="Navigation">
      <div className="tool-stack">
        <Tool label="Go to Header" active={editing==="header"} onClick={()=>go("header")}><ArrowUp/>Go to Header</Tool>
        <Tool label="Go to Footer" active={editing==="footer"} onClick={()=>go("footer")}><ArrowDown/>Go to Footer</Tool>
      </div>
      <div className="tool-stack">
        <div className="flex">
          <Tool label="Previous" disabled={page<=1} onClick={()=>go(editing,page-1)}><ArrowLeft/>Previous</Tool>
          <Tool label="Next" disabled={page>=s.pages} onClick={()=>go(editing,page+1)}>Next<ArrowRight/></Tool>
        </div>
        <Tool label="Link to Previous" disabled={!parts.variant.section} active={group.linked} onClick={group.toggleLink}>
          <Link2/>Link to Previous
        </Tool>
      </div>
    </Group>
    <Group label="Options">
      <div className="tool-stack">
        <label><input type="checkbox" checked={s.differentFirst} onChange={()=>update({differentFirst:!s.differentFirst})}/>Different First Page</label>
        <label><input type="checkbox" checked={s.differentEven} onChange={()=>update({differentEven:!s.differentEven})}/>Different Odd & Even Pages</label>
        <label><input type="checkbox" checked={parts.showBody} onChange={()=>parts.setShowBody(!parts.showBody)}/>Show Document Text</label>
      </div>
    </Group>
    <Group label="Position">
      <div className="tool-stack">{position("header")}{position("footer")}
        <Menu label="Insert Alignment Tab" icon="Insert Alignment Tab">
          <Choices values={["Left","Center","Right"]} choose={align=>editor.chain().focus().insertContent({type:"alignmentTab",attrs:{align}}).run()}/>
        </Menu>
      </div>
    </Group>
    <Group label="Close">
      <Tool label="Close Header and Footer" onClick={()=>go("body")}>
        <div className="flex flex-col items-center"><X className="text-red-600 !w-6 !h-6"/>Close Header<br/>and Footer</div>
      </Tool>
    </Group>
    {online && <Dialog title="Online Pictures" close={()=>{setOnline(false);report("");}} submit={onlinePicture}>
      <label>Image URL<input type="url" required name="url" placeholder="https://…" /></label>
      {message && <p role="alert">{message}</p>}
    </Dialog>}
    {!online && message && <button type="button" onClick={()=>report("")}>{message}</button>}
  </div>;
}




