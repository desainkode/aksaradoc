import type {Editor} from "@tiptap/react";
import {Shapes} from "lucide-react";
import {Menu} from "./Controls";
import {addShape,gallery,paths,recent} from "../../shapes";

export function ShapeGallery({editor,canvas,mini=false}:{editor:Editor;canvas:()=>void;mini?:boolean}){
  function item(kind:string){
    return <button type="button" key={kind} aria-label={kind} title={kind} onMouseDown={ev=>ev.preventDefault()}
      onClick={()=>addShape(editor,kind)}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d={paths[kind]} stroke="#244c78"
        fill={Object.hasOwn(gallery.Lines,kind)?"none":"#abcbea"} strokeWidth="5" strokeLinejoin="round"/></svg>
    </button>;
  }
  return <>
    {mini && <div className="shape-grid mini">{["Line","Arrow Line","Rectangle","Oval","Triangle","Diamond","Right Arrow","Star","Speech Bubble"].map(item)}</div>}
    <Menu label="Shapes" icon={<Shapes/>} wide>
      <h4>Recently Used Shapes</h4><div className="shape-grid">{recent(editor).map(item)}</div>
      {Object.entries(gallery).map(([name,items])=><div key={name}>
        <h4>{name}</h4><div className="shape-grid">{Object.keys(items).map(item)}</div>
      </div>)}
      <button type="button" onClick={canvas}>New Drawing Canvas</button>
    </Menu>
  </>;
}
