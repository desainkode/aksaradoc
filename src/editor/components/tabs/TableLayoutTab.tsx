import {useState} from "react";
import {useEditorState,type Editor} from "@tiptap/react";
import {addColumnAfter,addColumnBefore,addRowAfter,addRowBefore,deleteColumn,deleteRow,deleteTable,
  deleteCellSelection,isInTable,mergeCells,CellSelection} from "@tiptap/pm/tables";
import type {Command} from "@tiptap/pm/state";
import {AlignLeft,AlignCenter,AlignRight,Pencil,Eraser} from "lucide-react";
import {RibbonGroup as Group} from "../RibbonGroup";
import {Menu,Tool,Choices} from "../dropdowns/Controls";
import {Dialog} from "../Dialog";
import {useTools} from "../../tableTools";
import {cm} from "../../tabStops";
import {useWorkspace} from "../../workspace";
import {canSplit,cells,convert,divide,formula,resize,selectCells,sizes,sortTable,splitTable,tableAttrs} from "../../tableCommands";

const mean=(values:number[])=>Math.round(values.reduce((a,b)=>a+b,0)/values.length);
const unit=(px:number)=>Number((px/cm).toFixed(2));
const dirs=["horizontal-tb","vertical-rl","vertical-lr"];
const margins=["Top","Right","Bottom","Left"];
export function TableLayoutTab({editor:e}:{editor:Editor}){
  useEditorState({editor:e,selector:s=>s.transactionNumber});
  const {settings}=useWorkspace();
  const t=useTools();
  const [dialog,open]=useState("");
  if(!isInTable(e.state)) return null;
  const r=sizes(e,settings.zoom/100);
  const run=(cmd:Command)=>cmd(e.state,tr=>{
    if(r.table.attrs.columns&&[addColumnBefore,addColumnAfter,deleteColumn].includes(cmd)){
      const cols:string[]=JSON.parse(r.table.attrs.columns);
      if(cmd===deleteColumn)cols.splice(r.left,r.right-r.left);
      else cols.splice(cmd===addColumnBefore?r.left:r.right,0,"");
      tr.setNodeAttribute(r.tableStart-1,"columns",JSON.stringify(cols));
    }
    e.view.dispatch(tr);
  });
  const button=(label:string,action:()=>void=()=>open(label),disabled=false)=>
    <Tool label={label} disabled={disabled} onClick={action}>{label}</Tool>;
  const merged=new Set(r.map.map).size!==r.map.map.length;
  const repeat=Number(r.table.attrs.repeatRows??(r.table.firstChild!.firstChild!.type.name==="tableHeader"?1:0));
  const change=(vertical:boolean,n:number,all=false)=>{
    const values=vertical?r.heights:r.widths;
    const start=vertical?r.top:r.left,end=vertical?r.bottom:r.right;
    const next=values.map((v,i)=>all || (i>=start && i<end)?n:v);
    if(vertical) resize(e,undefined,next);else resize(e,next);
  };
  function dimension(vertical:boolean){
    const name=vertical?"Height":"Width";
    const value=unit(vertical?r.heights[r.top]:r.widths[r.left]);
    return <label>{name}<input key={name+value+r.pos} aria-label={name+" (cm)"} type="number" min=".1" max="100" step=".01"
      defaultValue={value} onKeyDown={ev=>{if(ev.key==="Enter") ev.currentTarget.blur();}}
      onBlur={ev=>{
        const input=ev.target;
        if(input.value && input.validity.valid && Number(input.value)!==value) change(vertical,Math.round(Number(input.value)*cm));
        else input.value=String(value);
      }}/>cm</label>;
  }
  function submit(form:FormData){
    const get=(key:string)=>String(form.get(key));
    switch(dialog){
      case "Delete Cells...":
        if(get("delete")==="Rows") run(deleteRow);
        else if(get("delete")==="Columns") run(deleteColumn);
        else {
          if(!(e.state.selection instanceof CellSelection)) selectCells(e,"Cell");
          run(deleteCellSelection);
        }
        break;
      case "Split Cells":divide(e,get("split")==="Columns");break;
      case "Sort":sortTable(e,Number(get("column")),get("order")==="Descending",!!form.get("header"));break;
      case "Properties":
        tableAttrs(e,{tableAlign:get("alignment")});
        change(false,Math.max(24,Math.round(Number(get("width"))*cm/r.map.width)),true);
        break;
      case "Cell Margins":cells(e,{padding:margins.map(k=>Number(get(k))+"cm").join(" ")},true);break;
      case "Convert to Text":convert(e,get("sep")==="Tabs"?"\t":get("sep")==="Paragraphs"?"\n":", ");break;
      case "Formula":formula(e,get("fn"),get("range"));break;
    }
    open("");
  }
  return <div className="doc-tools table-tools">
    <Group label="Table"><div className="tool-stack">
      <Menu label="Select" icon="Select"><Choices values={["Cell","Column","Row","Table"].map(n=>"Select "+n)}
        choose={n=>selectCells(e,n.slice(7))}/></Menu>
      <Tool label="View Gridlines" active={t.grid} onClick={()=>t.setGrid(!t.grid)}>View Gridlines</Tool>
      {button("Properties")}
    </div></Group>
    <Group label="Draw"><div className="tool-stack">
      <Tool label="Draw Table" active={t.mode==="Draw Table"} onClick={()=>t.toggle("Draw Table")}><Pencil/>Draw Table</Tool>
      <Tool label="Eraser" active={t.mode==="Eraser"} onClick={()=>t.toggle("Eraser")}><Eraser/>Eraser</Tool>
    </div></Group>
    <Group label="Rows & Columns">
      <Menu label="Delete" icon="Delete"><Choices values={["Delete Cells...","Delete Columns","Delete Rows","Delete Table"]}
        choose={n=>n.endsWith("...")?open(n):run(n==="Delete Rows"?deleteRow:n==="Delete Table"?deleteTable:deleteColumn)}/></Menu>
      <div className="tool-stack">{button("Insert Above",()=>run(addRowBefore))}{button("Insert Below",()=>run(addRowAfter))}</div>
      <div className="tool-stack">{button("Insert Left",()=>run(addColumnBefore))}{button("Insert Right",()=>run(addColumnAfter))}</div>
    </Group>
    <Group label="Merge"><div className="tool-stack">
      {button("Merge Cells",()=>run(mergeCells),!mergeCells(e.state))}
      {button("Split Cells",undefined,r.map.cellsInRect(r).length!==1)}
      {button("Split Table",()=>splitTable(e),!canSplit(e))}
    </div></Group>
    <Group label="Cell Size"><div className="tool-stack">
      {dimension(true)}{dimension(false)}
      <Menu label="AutoFit" icon="AutoFit"><Choices values={["AutoFit Contents","AutoFit Window","Fixed Column Width"]}
        choose={n=>resize(e,r.widths,undefined,n.endsWith("Contents")?"contents":n.endsWith("Window")?"window":"fixed")}/></Menu>
    </div><div className="tool-stack">
      {button("Distribute Rows",()=>change(true,mean(r.heights),true))}
      {button("Distribute Columns",()=>change(false,mean(r.widths),true))}
    </div></Group>
    <Group label="Alignment"><div className="cell-align">
      {["top","middle","bottom"].flatMap(vertical=>["left","center","right"].map((horizontal,i)=>{
        const Icon=[AlignLeft,AlignCenter,AlignRight][i],label="Align "+vertical+" "+horizontal;
        return <Tool key={label} label={label} active={r.cell.attrs.vertical===vertical && r.cell.attrs.horizontal===horizontal}
          onClick={()=>cells(e,{horizontal,vertical})}><Icon/></Tool>;
      }))}
    </div><div className="tool-stack">
      {button("Text Direction",()=>cells(e,{direction:dirs[(dirs.indexOf(r.cell.attrs.direction||dirs[0])+1)%3]}))}
      {button("Cell Margins")}
    </div></Group>
    <Group label="Data"><div className="tool-stack">
      {button("Sort",undefined,merged)}
      <Tool label="Repeat Header Rows" active={repeat>0} onClick={()=>tableAttrs(e,{repeatRows:String(repeat?0:r.bottom)})}>Repeat Header Rows</Tool>
      {button("Convert to Text")}
    </div>{button("Formula")}</Group>
    {dialog && <Dialog title={dialog} action="Apply" close={()=>open("")} submit={submit}>
      {dialog==="Properties" && <><label>Table width (cm)<input required type="number" name="width" min=".1" max="100" step=".01"
        defaultValue={unit(r.widths.reduce((a,b)=>a+b,0))}/></label>
        <label>Alignment<select name="alignment" defaultValue={r.table.attrs.tableAlign||"left"}>{["left","center","right"].map(n=><option key={n}>{n}</option>)}</select></label></>}
      {dialog==="Delete Cells..." && <label>Delete<select name="delete"><option>Cell contents</option><option>Rows</option><option>Columns</option></select></label>}
      {dialog==="Split Cells" && (r.cell.attrs.rowspan>1 || r.cell.attrs.colspan>1?<p>Restore the original cells.</p>:
        <label>Split into two<select name="split"><option>Columns</option><option>Rows</option></select></label>)}
      {dialog==="Cell Margins" && margins.map((n,i)=><label key={n}>{n} (cm)<input required type="number" min="0" max="10" step=".01" name={n}
        defaultValue={r.cell.attrs.padding?parseFloat(r.cell.attrs.padding.split(" ")[i]):(i%2?0.19:0.11)}/></label>)}
      {dialog==="Sort" && <><label>Sort by<select name="column" defaultValue={r.left}>
        {r.widths.map((_,i)=><option key={i} value={i}>Column {i+1}</option>)}</select></label>
        <label>Order<select name="order"><option>Ascending</option><option>Descending</option></select></label>
        <label><input name="header" type="checkbox" defaultChecked={!!repeat}/>Keep first row</label></>}
      {dialog==="Convert to Text" && <label>Separate text with<select name="sep"><option>Tabs</option><option>Commas</option><option>Paragraphs</option></select></label>}
      {dialog==="Formula" && <><label>Function<select name="fn">{["SUM","AVERAGE","COUNT","MIN","MAX"].map(n=><option key={n}>{n}</option>)}</select></label>
        <label>Range<select name="range">{["ABOVE","LEFT","BELOW","RIGHT"].map(n=><option key={n}>{n}</option>)}</select></label>
        <p>Replace this cell with the calculated value.</p></>}
    </Dialog>}
  </div>;
}
