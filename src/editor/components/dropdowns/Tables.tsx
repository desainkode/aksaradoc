import { useRef, useState } from "react";
import { Table2 } from "lucide-react";
import { useEditorState, type Editor } from "@tiptap/react";
import { addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, mergeCells, splitCell, toggleHeader } from "@tiptap/pm/tables";
import { insertTable } from "../../documentNodes";
import { Menu } from "./Controls";
import { Dialog } from "../Dialog";
import type { Spreadsheet } from "../../merge/source";

const defaults = { rows: 2, cols: 5, width: 2, fit: "window" };
let saved: typeof defaults | null = null;

export function Tables({ editor }: { editor: Editor }) {
  const [size, hover] = useState([0,0]);
  const [modal, open] = useState("");
  const [error, warn] = useState("");
  const [book,setBook]=useState<Spreadsheet>();
  const [loading,setLoading]=useState(false);
  const request=useRef(0);
  const inside = useEditorState({ editor, selector: ({editor}) => editor.isActive("table") });
  const { from, to } = editor.state.selection;
  const selected = editor.state.doc.textBetween(from, to, "\n");
  const initial = saved ?? defaults;
  const close = () => { request.current++;open("");warn("");setBook(undefined);setLoading(false); };
  async function load(file:File){
    const id=++request.current;
    setLoading(true);warn("");setBook(undefined);
    try{
      if(file.size>10*1024*1024) throw Error("Pilih berkas maksimal 10 MB.");
      const {readSpreadsheet}=await import("../../merge/source");
      const buffer=await file.arrayBuffer();
      if(id===request.current) setBook(readSpreadsheet(new Uint8Array(buffer)));
    }catch(err){if(id===request.current) warn(err instanceof Error?err.message:"Cannot read workbook.");}
    finally{if(id===request.current) setLoading(false);}
  }
  const commands = { "Add row": addRowAfter, "Add column": addColumnAfter, "Merge cells": mergeCells,
    "Split cell": splitCell, "Toggle header row": toggleHeader("row"), "Delete row": deleteRow, "Delete column": deleteColumn, "Delete table": deleteTable };
  return <>
    <Menu label="Table" icon={<><Table2 />Table</>} wide>
      {inside && Object.entries(commands).map(([name,command]) =>
        <button type="button" key={name} disabled={!command(editor.state)} onClick={() => {
          command(editor.state, editor.view.dispatch); editor.view.focus();
        }}>{name}</button>)}
      <h4>{size[0] ? size.join(" × ") + " Table" : "Insert Table"}</h4>
      <div className="table-grid" onMouseLeave={() => hover([0,0])}>
        {Array.from({ length: 80 }, (_,i) => {
          const x = i % 10 + 1, y = Math.floor(i/10) + 1;
          return <button key={i} type="button" aria-label={x + " columns " + y + " rows"}
            className={x <= size[0] && y <= size[1] ? "selected" : ""}
            onMouseEnter={() => hover([x,y])} onFocus={() => hover([x,y])}
            onClick={() => insertTable(editor,y,x)} />;
        })}
      </div>
      {["Insert Table", "Draw Table", "Convert Text to Table"].map(name =>
        <button type="button" key={name} onClick={() => open(name)}>{name}…</button>)}
      <button type="button" onClick={()=>open("Excel Spreadsheet")}>Excel Spreadsheet</button>
      <details><summary>Quick Tables</summary>
        <button type="button" onClick={() => insertTable(editor,5,3,"window",2,[["Task","Owner","Status"]],true)}>Task list</button>
        <button type="button" onClick={() => insertTable(editor,6,7,"window",2,[["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]],true)}>Weekly planner</button>
      </details>
    </Menu>
    {modal && <Dialog title={modal} close={close} submit={data => {
      if(modal==="Excel Spreadsheet"){
        if(loading || error && !book) return;
        try{
          const rows=book?book.read(Number(data.get("sheet"))):[["","A","B","C","D","E"],
            ...Array.from({length:7},(_,i)=>[String(i+1)])];
          const cols=rows.reduce((n,row)=>Math.max(n,row.length),0);
          if(!rows.length) return warn("This sheet is empty.");
          if(!insertTable(editor,rows.length,cols,"window",2,rows,!book||data.has("header")))
            return warn("Use at most 100 rows and 30 columns.");
        }catch(err){return warn(err instanceof Error?err.message:"Cannot insert sheet.");}
      } else if (modal === "Convert Text to Table") {
        const source = String(data.get("source")).trim();
        if (!source) return warn("Select or enter text first.");
        const rows = source.split(/\r?\n/).map(line => line.split(data.get("separator") === "Tab" ? "\t" : String(data.get("separator"))));
        const cols = rows.reduce((max,row) => Math.max(max,row.length),0);
        if (!insertTable(editor,rows.length,cols,"window",2,rows,data.has("header"))) return warn("Use at most 100 rows and 30 columns.");
      } else if (modal === "Draw Table") {
        if (!size[0]) return warn("Drag over the grid first.");
        insertTable(editor,size[1],size[0],"window",2,[],data.has("header"));
      } else {
        const options = { rows: Number(data.get("rows")), cols: Number(data.get("cols")), fit: String(data.get("fit")), width: Number(data.get("width")) };
        saved = data.has("remember") ? options : null;
        insertTable(editor,options.rows,options.cols,options.fit,options.width,[],data.has("header"));
      }
      close();
    }}>
      {modal==="Excel Spreadsheet"?<>
        <p>Insert a blank grid or import values from a local workbook as an editable table.</p>
        <label>Workbook<input type="file" accept=".xlsx" disabled={loading} onChange={ev=>{
          const file=ev.target.files?.[0];
          if(file) void load(file);
        }}/></label>
        {loading && <p role="status">Reading workbook…</p>}
        {book && <label>Sheet<select name="sheet" onChange={()=>warn("")}>
          {book.sheets.map((name,i)=><option key={i} value={i}>{name}</option>)}
        </select></label>}
      </>:modal === "Draw Table" ? <>
        <p>Drag from the upper left to size the table. {size.join(" × ")}</p>
        <div className="table-grid">{Array.from({length:80},(_,i) => {
          const x = i%10+1, y = Math.floor(i/10)+1;
          return <button type="button" key={i} aria-label={x + " by " + y}
            className={x<=size[0] && y<=size[1] ? "selected" : ""}
            onPointerDown={() => hover([x,y])} onPointerEnter={e => { if(e.buttons) hover([x,y]); }} />;
        })}</div>
      </> : modal === "Convert Text to Table" ? <>
        <label>Text<textarea name="source" rows={5} defaultValue={selected} required /></label>
        <label>Separate at<select name="separator"><option>Tab</option><option>,</option><option>;</option><option>|</option></select></label>
      </> : <>
        <label>Number of columns<input type="number" name="cols" min={1} max={30} required defaultValue={initial.cols} /></label>
        <label>Number of rows<input type="number" name="rows" min={1} max={100} required defaultValue={initial.rows} /></label>
        <fieldset><legend>AutoFit behavior</legend>
          {Object.entries({fixed:"Fixed column width",contents:"AutoFit to contents",window:"AutoFit to window"}).map(([value,label]) =>
            <label key={value}><input type="radio" name="fit" value={value} defaultChecked={value===initial.fit} />{label}</label>)}
          <label>Fixed width (cm)<input name="width" type="number" min=".2" max="20" step=".1" defaultValue={initial.width} required /></label>
        </fieldset>
        <label><input type="checkbox" name="remember" defaultChecked={!!saved} />Remember dimensions for new tables</label>
      </>}
      <label><input type="checkbox" name="header" />Repeat first row as header across columns and pages</label>
      {error && <p role="alert">{error}</p>}
    </Dialog>}
  </>;
}
