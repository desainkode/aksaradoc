import { useWorkspace, modes } from "../../workspace";
import { RibbonGroup as Group } from "../RibbonGroup";
import { Menu, Tool, Choices } from "../dropdowns/Controls";
import { BookOpen, FileText, Globe, ListTree, NotebookPen, PanelLeft, Columns2 } from "lucide-react";

export function ViewTab() {
  const {settings:s,update}=useWorkspace();
  const icons=[BookOpen, FileText, Globe, ListTree, NotebookPen];
  return <div className="doc-tools">
    <Group label="Views">{modes.map((mode,i)=>{
      const Icon=icons[i];
      return <Tool key={mode} label={mode} active={s.mode===mode} onClick={()=>update({mode,fit:""})}>
        <div className="flex flex-col items-center gap-1"><Icon/>{mode}</div>
      </Tool>;
    })}</Group>
    <Group label="Page Movement">
      <div className="tool-stack">{["Vertical","Side to Side"].map(movement=>
        <Tool key={movement} label={movement} active={s.movement===movement} onClick={()=>update({movement,mode:"Print Layout",fit:""})}>{movement}</Tool>)}</div>
    </Group>
    <Group label="Show">
      <div className="tool-stack">
        <label><input type="checkbox" checked={s.ruler} onChange={()=>update({ruler:!s.ruler})}/>Ruler</label>
        <label><input type="checkbox" checked={s.grid} onChange={()=>update({grid:!s.grid})}/>Gridlines</label>
        <label><input type="checkbox" checked={s.pane==="headings"} onChange={()=>update({pane:s.pane==="headings"?"":"headings"})}/>Navigation Pane</label>
      </div>
    </Group>
    <Group label="Zoom">
      <div className="tool-stack">
        <Menu label="Zoom" icon={s.zoom+"%"}>
          <Choices values={["50%","75%","100%","125%","150%"]} choose={value=>update({zoom:parseInt(value),fit:""})}/>
        </Menu>
        <Tool label="Reset zoom" onClick={()=>update({zoom:100,fit:""})}>100%</Tool>
      </div>
      <div className="tool-stack">
        {["One Page","Multiple Pages","Page Width"].map(fit=>
          <Tool key={fit} label={fit} active={s.fit===fit} onClick={()=>update({fit,mode:"Print Layout",movement:fit==="Multiple Pages"?"Side to Side":"Vertical"})}>{fit}</Tool>)}
      </div>
    </Group>
    <Group label="Window">
      <Tool label="Split" active={s.split==="rows"} onClick={()=>update({split:s.split==="rows"?"":"rows"})}><PanelLeft/>Split</Tool>
      <Tool label="View Side by Side" active={s.split==="columns"} onClick={()=>update({split:s.split==="columns"?"":"columns"})}><Columns2/></Tool>
      <Menu label="Window" icon="Window">
        <button type="button" onClick={()=>update({split:"window"})}>New Window</button>
        <button type="button" onClick={()=>update({split:"columns",fit:"Page Width"})}>Arrange All</button>
        <label><input type="checkbox" checked={s.sync} onChange={()=>update({sync:!s.sync})}/>Synchronous Scrolling</label>
        <button type="button" onClick={()=>update({split:"",fit:"",sync:false,zoom:100})}>Reset Window Position</button>
        <button type="button" onClick={()=>update({split:s.split==="columns"?"rows":"columns"})}>Switch Windows</button>
      </Menu>
    </Group>
  </div>;
}

