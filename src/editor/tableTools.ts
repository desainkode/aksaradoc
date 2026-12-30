import {createContext,useContext,useState} from "react";
export type Mode=""|"Draw Table"|"Eraser"|"Border Painter";
export function useTableState(){
  const [mode,setMode]=useState<Mode>("");
  const [grid,setGrid]=useState(false);
  const [color,setColor]=useState("#202020");
  const [weight,setWeight]=useState(1);
  const [line,setLine]=useState("Solid");
  const [custom,setCustom]=useState<Record<string,string>>({});
  const pattern:Record<string,string>={"Dotted":"dotted","Short Dash":"dashed","Long Dash":"longdash",
    "Dash Dot":"dashdot","Dash Dot Dot":"dashdotdot","Double":"double","Triple":"triple","Thick Thin":"thickthin","Thin Thick":"thinthick"};
  const pen=line==="No Border"?"none":weight+"pt "+(pattern[line]||"solid")+" "+color;
  function toggle(next:Mode){setMode(mode===next?"":next);}
  return {mode,setMode,toggle,grid,setGrid,color,setColor,weight,setWeight,line,setLine,pen,custom,setCustom};
}
export const TableTools=createContext<ReturnType<typeof useTableState>>(null!);
export const useTools=()=>useContext(TableTools);
