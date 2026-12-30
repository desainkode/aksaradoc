import {useState} from "react";
import {useEditorState,type Editor} from "@tiptap/react";
import {isInTable} from "@tiptap/pm/tables";
import {PaintBucket,Paintbrush,Grid2X2} from "lucide-react";
import {RibbonGroup as Group} from "../RibbonGroup";
import {Menu,Tool,Choices} from "../dropdowns/Controls";
import {Palette} from "../dropdowns/Palette";
import {Dialog} from "../Dialog";
import {borders,cells,current,tableAttrs} from "../../tableCommands";
import {lineNames} from "../../tableFormat";
import {useTools} from "../../tableTools";

const colors=["#185abd","#4472c4","#548235","#ed7d31","#8064a2","#c00000","#008080","#595959"];
const choices=["Bottom Border","Top Border","Left Border","Right Border","No Border","All Borders","Outside Borders",
  "Inside Borders","Inside Horizontal","Inside Vertical","Diagonal Down","Diagonal Up","Horizontal Line","Draw Table","View Gridlines","Borders and Shading..."];
const flags={"Header Row":"header","Total Row":"total","Banded Rows":"rows","First Column":"first","Last Column":"last","Banded Columns":"columns"};
const weights=[0.5,0.75,1,1.5,2.25,3,4.5,6];

export function TableDesignTab({editor:e}:{editor:Editor}){
  useEditorState({editor:e,selector:s=>s.transactionNumber});
  const t=useTools();
  const [dialog,open]=useState("");
  if(!isInTable(e.state)) return null;
  const {table}=current(e);
  const options=new Set<string>((table.attrs.options||"").split(" ").filter(Boolean));
  const apply=(theme:string|null,style="grid header rows")=>tableAttrs(e,{theme,options:style||null});
  function preview(color:string,name:string,plain=false){
    return <button key={name} type="button" aria-label={name} title={name}
      onClick={()=>apply(color,plain?"plain header":"grid header rows")}>
      <span className="table-preview" style={{color}} data-plain={plain}/>
    </button>;
  }
  function border(name:string){
    if(name==="Draw Table") t.toggle(name);
    else if(name==="View Gridlines") t.setGrid(!t.grid);
    else if(name.endsWith("...")) open(name);
    else borders(e,name,t.pen,t.color);
  }
  function line(name:string){
    t.setLine(name);
    t.setWeight(name==="Medium"?1.5:name==="Thick"?3:name==="Solid"?0.5:t.weight);
  }
  return <div className="doc-tools table-tools">
    <Group label="Table Style Options">
      <div className="table-options">{Object.entries(flags).map(([label,key])=>
        <label key={key}><input type="checkbox" checked={options.has(key)} onChange={()=>{
          if(options.has(key)) options.delete(key);else options.add(key);
          apply(table.attrs.theme,Array.from(options).join(" "));
        }}/>{label}</label>)}</div>
    </Group>
    <Group label="Table Styles">
      <div className="table-strip">{colors.slice(0,4).map((c,i)=>preview(c,"Quick Style "+(i+1)))}</div>
      <Menu label="Table Styles" wide>
        <h4>Plain Tables</h4><div className="table-strip">{colors.slice(0,4).map((c,i)=>preview(c,"Plain "+(i+1),true))}</div>
        <h4>Grid Tables</h4><div className="table-strip">{colors.map((c,i)=>preview(c,"Grid "+(i+1)))}</div>
        {!!Object.keys(t.custom).length && <><h4>Custom</h4><div className="table-strip">{Object.entries(t.custom).map(([n,c])=>preview(c,n))}</div></>}
        <Choices values={["Modify Table Style...","Clear","New Table Style..."]} choose={name=>{
          if(name==="Clear") apply(null,"");else open(name);
        }}/>
      </Menu>
      <Menu label="Shading" icon={<><PaintBucket/>Shading</>} wide>
        <button type="button" onClick={()=>cells(e,{fill:null})}>No Color</button>
        <Palette choose={fill=>cells(e,{fill})}/>
      </Menu>
    </Group>
    <Group label="Borders">
      <Menu label="Border Styles" icon="Border Styles">
        {colors.map((c,i)=><button key={c} onClick={()=>{t.setColor(c);t.setLine(i%2?"Double":"Solid");t.setWeight(i%2?3:1);}}>
          <span style={{borderBottom:(i%2?"4px double ":"2px solid ")+c,width:84}}/>Style {i+1}</button>)}
      </Menu>
      <div className="tool-stack">
        <select aria-label="Pen Style" title="Pen Style" value={t.line} onChange={ev=>line(ev.target.value)}>
          {lineNames.map(n=><option key={n}>{n}</option>)}</select>
        <select aria-label="Line Weight" value={t.weight} onChange={ev=>t.setWeight(Number(ev.target.value))}>
          {weights.map(n=><option value={n} key={n}>{n} pt</option>)}</select>
        <Menu label="Pen Color" wide icon={<><span style={{background:t.color,width:14,height:12}}/>Pen Color</>}>
          <Palette choose={t.setColor}/>
        </Menu>
      </div>
      <Menu label="Borders" icon={<><Grid2X2/>Borders</>}><Choices values={choices} choose={border}/></Menu>
      <Tool label="Border Painter" active={t.mode==="Border Painter"} onClick={()=>t.toggle("Border Painter")}><Paintbrush/>Border Painter</Tool>
    </Group>
    {dialog && <Dialog title={dialog} close={()=>open("")} action="Apply" submit={form=>{
      const color=String(form.get("color"));
      if(dialog.startsWith("Borders")){
        const kind=String(form.get("border"));
        const fill=String(form.get("fill"));
        if(form.get("shade")) cells(e,{fill});
        borders(e,kind,t.pen.replace(t.color,color),color);
        t.setColor(color);
      }else{
        const name=String(form.get("name")).trim();
        t.setCustom({...t.custom,[name]:color});
        apply(color,dialog.startsWith("Modify")?table.attrs.options||"grid header rows":undefined);
      }
      open("");
    }}>
      {dialog.startsWith("Borders")?<><label>Apply to selection<select name="border" defaultValue="All Borders">
        {choices.slice(0,13).map(n=><option key={n}>{n}</option>)}</select></label>
        <label><input type="checkbox" name="shade"/>Shading<input type="color" name="fill" defaultValue="#e1ecfa"/></label></>:
        <label>Style name<input name="name" required defaultValue={dialog.startsWith("Modify")?
          Object.keys(t.custom).find(k=>t.custom[k]===table.attrs.theme)||"Modified Style":"My Table"}/></label>}
      <label>Color<input type="color" name="color" defaultValue={dialog.startsWith("Borders")?t.color:table.attrs.theme||colors[0]}/></label>
    </Dialog>}
  </div>;
}
