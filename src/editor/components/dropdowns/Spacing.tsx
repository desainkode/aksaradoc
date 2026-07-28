import {useState} from "react";
import type {Editor} from "@tiptap/react";
import {Dialog} from "../Dialog";
import {paragraph} from "../../formatting";
import {centimeters} from "../../tabStops";

const modes=["Single","1.5 lines","Double","At least","Exactly","Multiple"];
const round=(v:number)=>Math.round(v*100)/100;
const flags={widows:"Widow/Orphan control",keepNext:"Keep with next",keepLines:"Keep lines together",pageBefore:"Page break before"};
export function Spacing({editor,close}:{editor:Editor;close:()=>void}){
  const a=editor.state.selection.$from.parent.attrs;
  const cm=(key:string)=>round(centimeters(a[key]));
  const pts=(key:string,defaultPt:number)=>a[key]?round(centimeters(a[key])*72/2.54):defaultPt;
  const indent=cm("text-indent");
  const raw=String(a["line-height"]||"1.5");
  const fixed=!!centimeters(raw);
  const [mode,setMode]=useState(fixed?a.lineRule==="atLeast"?3:4:({"1":0,"1.5":1,"2":2}[raw]??5));
  const [form,set]=useState({align:a["text-align"]||"left",outline:a.outline||"",left:cm("margin-left"),right:cm("margin-right"),
    special:indent<0?"Hanging":indent?"First line":"None",by:Math.abs(indent)||1.27,
    before:pts("margin-top",0),after:pts("margin-bottom",8),points:pts("line-height",12)||12,multiple:fixed?1.15:parseFloat(raw)||1.15});
  const line=mode<3?["1","1.5","2"][mode]:mode===5?String(form.multiple):form.points+"pt";
  const first=form.special==="None"?0:form.by*(form.special==="Hanging"?-1:1);
  const [page,show]=useState(false);
  function field(key:"left"|"right"|"by"|"before"|"after"|"points"|"multiple",label:string,max:number,disabled=false){
    return <label>{label}<input type="number" required step="0.01" min={key==="multiple"||key==="points"?0.1:0} max={max}
      disabled={disabled} key={key} defaultValue={form[key]} onChange={e=>set({...form,[key]:Number(e.target.value)})}/></label>;
  }
  return <Dialog title="Paragraph" close={close} action="OK" submit={data=>{
    const patch:Record<string,string|null>={"text-align":form.align,outline:form.outline||null,
      "margin-left":form.left+"cm","margin-right":form.right+"cm","text-indent":first+"cm",
      "margin-top":form.before+"pt","margin-bottom":form.after+"pt","line-height":line,
      lineRule:mode===3?"atLeast":null,contextual:data.has("contextual")?"1":null};
    for(const key of Object.keys(flags))patch[key]=data.has(key)?"1":"0";
    close();paragraph(editor,patch);
  }}>
    <div className="para-tabs">{["Indents and Spacing","Line and Page Breaks"].map((label,i)=>
      <button key={label} type="button" aria-pressed={!!i===page} onClick={()=>show(!!i)}>{label}</button>)}</div>
    <div hidden={page}>
      <div className="para-fields">
        <label>Alignment<select value={form.align} onChange={e=>set({...form,align:e.target.value})}>
          {["Left","Centered","Right","Justified"].map((label,i)=><option key={label} value={["left","center","right","justify"][i]}>{label}</option>)}</select></label>
        <label>Outline level<select value={form.outline} onChange={e=>set({...form,outline:e.target.value})}>
          <option value="">Body Text</option>{Array.from({length:9},(_,i)=><option key={i} value={i+1}>Level {i+1}</option>)}</select></label>
        <h4>Indentation</h4>
        {field("left","Left (cm)",40)}{field("right","Right (cm)",40)}
        <label>Special<select value={form.special} onChange={e=>set({...form,special:e.target.value})}>
          {["None","First line","Hanging"].map(v=><option key={v}>{v}</option>)}</select></label>
        {field("by","By (cm)",40,form.special==="None")}
        <h4>Spacing</h4>
        {field("before","Before (pt)",720)}{field("after","After (pt)",720)}
        <label>Line spacing<select value={mode} onChange={e=>setMode(Number(e.target.value))}>
          {modes.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>
        {mode===5?field("multiple","At",9.99):field("points","At (pt)",720,mode<3)}
      </div>
      <label><input type="checkbox" name="contextual" defaultChecked={a.contextual==="1"}/>Don't add space between paragraphs of the same style</label>
    </div>
    <div hidden={!page}>{Object.entries(flags).map(([key,label])=><label key={key}>
      <input type="checkbox" name={key} defaultChecked={a[key]?a[key]==="1":key==="widows"}/>{label}</label>)}</div>
    <div className="para-preview">Preview
      <div style={{margin:form.before+"pt "+form.right+"cm "+form.after+"pt "+form.left+"cm",textIndent:first+"cm",
        textAlign:form.align,lineHeight:mode===3?"max(1.2em,"+line+")":line}}>AksaraDoc shows the selected paragraph settings here.<br/>This is the next line of text.</div>
      Next paragraph
    </div>
  </Dialog>
}
