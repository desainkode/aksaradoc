import { useState } from "react";
import { Dialog } from "./Dialog";
import { dimensions, papers, useWorkspace, validSize, type Settings } from "../workspace";
import type { Margins } from "../pageSettings";

export const sections = ["Continuous","New column","Next Page","Even Page","Odd Page"];
export function PageSetup({ initial, close, remember }: {
  initial:string; close:()=>void; remember:(m:Margins)=>void;
}) {
  const { settings, update } = useWorkspace();
  const [draft, set] = useState(settings);
  const [tab, choose] = useState(initial==="Columns"?"Layout":initial);
  const change = (patch: Partial<Settings>) => set({...draft,...patch});
  const {width,height,margins:m} = dimensions(draft);
  function number(label:string, value:number, apply:(n:number)=>void, min=0) {
    return <label>{label}<input type="number" min={min} max={100} step=".01" required value={value}
      onChange={e=>apply(Number(e.target.value))} /></label>;
  }
  function select(label:string, options:string[], value:string, apply:(v:string)=>void) {
    return <label>{label}<select value={value} onChange={e=>apply(e.target.value)}>
      {options.map(o=><option key={o}>{o}</option>)}</select></label>;
  }
  return <Dialog title="Page Setup" close={close} action="Apply" submit={()=>{
    if(!validSize(draft)) return;
    const {margins,landscape,paper,width,height,gutter,gutterSide,mirrored,section,vertical,source,
      differentFirst,differentEven,headerEdge,footerEdge,columns,columnGap,columnStyle} = draft;
    update({margins,landscape,paper,width,height,gutter,gutterSide,mirrored,section,vertical,source,
      differentFirst,differentEven,headerEdge,footerEdge,columns,columnGap,columnStyle});
    if (margins!==settings.margins) remember(margins);
    close();
  }}>
    <div className="flex gap-1">{["Margins","Paper","Layout"].map(name=>
      <button type="button" key={name} aria-pressed={tab===name} onClick={()=>choose(name)}>{name}</button>)}</div>
    <div className="flex gap-5 items-start">
      <div className="flex-1" key={tab}>
        {tab==="Margins" && <>
          <h4>Margins (cm)</h4>
          {(Object.keys(m) as (keyof Margins)[]).map(side=><div key={side}>
            {number(side,draft.margins[side],v=>change({margins:{...draft.margins,[side]:v}}))}</div>)}
          {number("Gutter",draft.gutter,gutter=>change({gutter}))}
          {select("Gutter position",["Left","Top"],draft.gutterSide,gutterSide=>change({gutterSide}))}
          {select("Orientation",["Portrait","Landscape"],draft.landscape?"Landscape":"Portrait",v=>change({landscape:v==="Landscape"}))}
          {select("Multiple pages",["Normal","Mirror margins"],draft.mirrored?"Mirror margins":"Normal",v=>change({mirrored:v!=="Normal"}))}
        </>}
        {tab==="Paper" && <>
          {select("Paper size",[...Object.keys(papers),"Custom"],draft.paper,paper=>{
            const [width,height]=papers[paper]||[draft.width,draft.height]; change({paper,width,height});
          })}
          <div>
            {number("Width (cm)",draft.width,width=>change({width,paper:"Custom"}),3)}
            {number("Height (cm)",draft.height,height=>change({height,paper:"Custom"}),3)}
          </div>
          {select("Paper source",["Default tray","Manual feed","Tray 1","Tray 2"],draft.source,source=>change({source}))}
          <p>Tray selection is a document preference. Choose the tray in the print dialog.</p>
        </>}
        {tab==="Layout" && <>
          {select("Section start",sections,draft.section,section=>change({section}))}
          <label><input type="checkbox" checked={draft.differentFirst} onChange={e=>change({differentFirst:e.target.checked})}/>Different first page</label>
          <label><input type="checkbox" checked={draft.differentEven} onChange={e=>change({differentEven:e.target.checked})}/>Different odd and even</label>
          {number("Header from edge (cm)",draft.headerEdge,headerEdge=>change({headerEdge}))}
          {number("Footer from edge (cm)",draft.footerEdge,footerEdge=>change({footerEdge}))}
          {select("Vertical alignment",["Top","Center","Justified","Bottom"],draft.vertical,vertical=>change({vertical}))}
          <label>Columns<input type="number" min="1" max="6" required autoFocus={initial==="Columns"} defaultValue={draft.columns}
            onChange={e=>change({columns:Number(e.target.value),columnStyle:"Custom"})} /></label>
          {number("Gap (cm)",draft.columnGap,columnGap=>change({columnGap}))}
        </>}
      </div>
      <div className="text-center text-xs">
        <div className="bg-white border shadow-sm relative mx-auto mb-2" style={{width:110,height:Math.min(220,110*height/width)}}>
          <div className="absolute flex" style={{inset:[m.top/height,m.right/width,m.bottom/height,m.left/width].map(n=>n*100+"%").join(" "),gap:draft.columnGap/width*100+"%"}}>
            {Array.from({length:Math.min(6,draft.columns)},(_,i)=><div key={i} className="flex-1" style={{background:"repeating-linear-gradient(#8596ac 0 1px,transparent 1px 4px)"}}/>)}
          </div>
        </div>{width} × {height} cm
      </div>
    </div>
    <p>Apply to whole document</p>
    {!validSize(draft) && <p role="alert">Leave at least 1 cm per column and 2 cm of writing height.</p>}
  </Dialog>;
}


