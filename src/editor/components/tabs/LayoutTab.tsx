import { NodeSelection } from "@tiptap/pm/state";
import { useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { Settings2, Columns2, RotateCw, Layers } from "lucide-react";
import { RibbonGroup as Group } from "../RibbonGroup";
import { Menu, Choices, Tool } from "../dropdowns/Controls";
import { marginPresets, presetMargins } from "../../pageSettings";
import { useWorkspace, validSize, papers, type Settings } from "../../workspace";
import { PageSetup, sections } from "../PageSetup";
import { insertBreak } from "../../documentNodes";
import { centimeters } from "../../tabStops";
import { selectedShape,patchShape } from "../../shapes";
import { wraps } from "./ShapeFormatTab";

export function LayoutTab({editor}:{editor:Editor}) {
  const { settings:s, update } = useWorkspace();
  const [setup,open]=useState("");
  const last=s.lastMargins;
  const [warning,warn]=useState("");
  const names = Object.keys(marginPresets) as (keyof typeof marginPresets)[];
  const current = names.find(n=>JSON.stringify(s.margins)===JSON.stringify(presetMargins(n)));
  useEditorState({editor,selector:state=>state.transactionNumber});
  const attrs=editor.state.selection.$from.parent.attrs;
  function change(patch:Partial<Settings>) {
    if(!validSize({...s,...patch})) return warn("Reduce margins or columns first.");
    warn(""); update(patch);
  }
  function field(name:string, key:string, unit:string, fallback=0) {
    const n = unit==="cm"?Number(centimeters(attrs[key]).toFixed(2)):parseFloat(attrs[key] ?? fallback);
    return <label>{name}<input type="number" min={0} max={unit==="cm"?20:200} step={unit==="cm"?.01:1}
      value={n} onChange={e=>{if(e.target.validity.valid) {
        const value = Number(e.target.value)+unit;
        editor.chain().updateAttributes("paragraph",{[key]:value}).updateAttributes("heading",{[key]:value}).run();
      }}}/>{unit}</label>;
  }
  const shape=selectedShape(editor);
  const picture=editor.getAttributes("picture");
  const pic=shape??picture;
  const active=!!shape || editor.isActive("picture");
  function arrange(patch:Record<string,unknown>) {
    if(shape) return patchShape(editor,patch);
    const {doc,tr,selection}=editor.state;
    doc.descendants((node,pos)=>{
      if(node.type.name!=="picture") return;
      if(pos===selection.from || (pic.groupId && node.attrs.groupId===pic.groupId))
        tr.setNodeMarkup(pos,undefined,{...node.attrs,...patch});
    });
    if(editor.state.selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc,editor.state.selection.from));
    editor.view.dispatch(tr);
  }
  return <div className="doc-tools">
    <Group label="Page Setup">
      <div className="tool-stack">
        <label>Margins<select value={s.mirrored?"Mirrored":current||"Custom"} onChange={e=>{
          const name=e.target.value;
          if(name==="Custom") open("Margins");
          else if(name==="Mirrored") change({mirrored:true});
          else change({mirrored:false,margins:name==="Last" ? last! : presetMargins(name as keyof typeof marginPresets)});
        }}>
          {last && <option value="Last">Last Custom Setting</option>}
          {names.map(n=><option key={n} value={n}>{n} ({[...new Set(marginPresets[n])].join(" / ")} cm)</option>)}
          <option>Mirrored</option><option value="Custom">Custom Margins…</option>
        </select></label>
        <label>Orientation<select value={s.landscape?"Landscape":"Portrait"} onChange={e=>change({landscape:e.target.value==="Landscape"})}>
          <option>Portrait</option><option>Landscape</option></select></label>
      </div>
      <div className="tool-stack">
        <label>Size<select value={s.paper} onChange={e=>{
          const paper=e.target.value;
          if(paper==="Custom") return open("Paper");
          const [width,height]=papers[paper];change({paper,width,height});
        }}>{Object.keys(papers).map(p=><option key={p}>{p}</option>)}<option value="Custom">More Paper Sizes…</option></select></label>
        <Menu label="Columns" icon={<><Columns2 />Columns</>}>
          <Choices values={["One","Two","Three","Left","Right"]} choose={columnStyle=>change({columnStyle,columns:columnStyle==="One"?1:columnStyle==="Three"?3:2})}/>
          <button type="button" onClick={()=>open("Columns")}>More Columns…</button>
        </Menu>
      </div>
      <div className="tool-stack">
        {editor.schema.nodes.pageBreak && <Menu label="Breaks" icon="Breaks">
          <h4>Page Breaks</h4>
          <Choices values={["Page","Column","Text Wrapping"]} choose={kind=>kind==="Text Wrapping"?editor.chain().focus().setHardBreak().run():insertBreak(editor,kind)}/>
          <h4>Section Breaks</h4>
          <Choices values={sections} choose={kind=>insertBreak(editor,kind)}/>
        </Menu>}
        <Tool label="Page Setup" onClick={()=>open("Margins")}><Settings2 />Page Setup</Tool>
      </div>
      <div className="tool-stack">
        <label><input type="checkbox" checked={s.lines} onChange={()=>update({lines:!s.lines})}/>Line Numbers</label>
        <label><input type="checkbox" checked={s.hyphen} onChange={()=>update({hyphen:!s.hyphen})}/>Hyphenation</label>
      </div>
      {warning && <button type="button" onClick={()=>warn("")}>{warning}</button>}
    </Group>
    <Group label="Paragraph">
      <div className="tool-stack"><strong>Indent</strong>{field("Left","margin-left","cm")}{field("Right","margin-right","cm")}</div>
      <div className="tool-stack"><strong>Spacing</strong>{field("Before","margin-top","pt")}{field("After","margin-bottom","pt",8)}</div>
    </Group>
    <Group label="Arrange">
      <Tool label="Selection Pane" active={s.pane==="objects"} onClick={()=>update({pane:s.pane==="objects"?"":"objects"})}><Layers />Selection Pane</Tool>
      <Menu label="Arrange" icon="Arrange">
        {!active ? <p>Select a picture or shape first.</p> : <>
          <h4>Position</h4>
          {(["x","y"] as const).map(key=><label key={key}>{key.toUpperCase()} ({shape?"cm":"px"})<input type="number" step={shape ? .01 : 1} value={pic[key]} onChange={e=>arrange({[key]:Number(e.target.value)})}/></label>)}
          {!shape && <label>Width %<input type="range" min="5" max="100" value={picture.width} onChange={e=>arrange({width:Number(e.target.value)})}/></label>}
          <h4>Align</h4><Choices values={["Left","Center","Right"]} choose={v=>arrange(shape?{position:v,x:0}:{align:v.toLowerCase(),wrap:"none"})}/>
          <h4>Wrap Text</h4><Choices values={shape?wraps:["None","Float left","Float right"]} choose={v=>arrange({wrap:shape?v:v.split(" ").pop()!.toLowerCase()})}/>
          <button type="button" onClick={()=>arrange({layer:Number(pic.layer)+1})}>Bring Forward</button>
          <button type="button" onClick={()=>arrange({layer:Math.max(0,Number(pic.layer)-1)})}>Send Backward</button>
          <button type="button" onClick={()=>{
            const {doc,tr}=editor.state; const all=Date.now().toString();
            if(pic.groupId) return arrange({groupId:""});
            doc.descendants((node,pos)=>{if(node.type.name===(shape?"shape":"picture")) tr.setNodeAttribute(pos,"groupId",all);});
            if(editor.state.selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc,editor.state.selection.from));
    editor.view.dispatch(tr);
          }}>{pic.groupId?"Ungroup":shape?"Group all shapes":"Group all pictures"}</button>
        </>}
      </Menu>
      <Tool label="Rotate" disabled={!active} onClick={()=>arrange({angle:(Number(pic.angle)+90)%360})}><RotateCw /></Tool>
    </Group>
    {setup && <PageSetup initial={setup} close={()=>open("")} remember={lastMargins=>update({lastMargins})}/>}
  </div>;
}




