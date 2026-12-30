import type { Editor } from "@tiptap/react";
import { TableMap } from "@tiptap/pm/tables";
import { cm } from "./tabStops";

export type Boundary={ at:number; index:number; resize:(delta:number)=>void };

// Positions are unzoomed pixels relative to the whole sheet, including page gaps.
// Split tables use display:contents for rows, so measure the actual cells.
export function tableRuler(editor:Editor,scale:number) {
  const {state,view}=editor;
  const {$from}=state.selection;
  let depth=$from.depth;
  while(depth && $from.node(depth).type.name!=="table") depth--;
  if(!depth) return;
  const table=$from.node(depth), start=$from.start(depth);
  const map=TableMap.get(table);
  const origin=view.dom.closest(".sheet-surface")!.getBoundingClientRect();
  const x:number[]=[], rows:Boundary[]=[];
  const tops:number[]=[], bottoms:number[]=[];
  let left=0,right=0;
  const active=depth<$from.depth-1?$from.before(depth+2):$from.pos;
  const cells=Array.from(new Set(map.map),offset=>{
    const pos=start+offset;
    const rect=map.findCell(offset);
    const box=(view.nodeDOM(pos) as HTMLElement).getBoundingClientRect();
    const l=(box.left-origin.left)/scale, r=(box.right-origin.left)/scale;
    if(pos===active) {left=l;right=r;}
    x[rect.left]=l;
    x[rect.right]=r;
    tops[rect.top]=(box.top-origin.top)/scale;
    bottoms[rect.bottom-1]=(box.bottom-origin.top)/scale;
    return {pos,...rect,x:l,y:(box.top-origin.top)/scale,w:box.width/scale,h:box.height/scale};
  });
  if(right<=left) return;
  table.forEach((_,offset,i)=>{
    if(tops[i]==null || bottoms[i]==null) return;
    rows.push({at:bottoms[i],index:i+1,resize(delta){
      if(editor.state.doc!==state.doc || !editor.isEditable) return;
      const height=Math.max(16,Math.round(bottoms[i]-tops[i]+delta));
      view.dispatch(editor.state.tr.setNodeAttribute(start+offset,"rowHeight",height));
    }});
  });
  // A boundary covered by merged cells in every row has no visible edge.
  const columns:Boundary[]=[];
  for(let i=1;i<=map.width;i++){
    if(x[i]==null) continue;
    columns.push({at:x[i],index:i,resize(delta){
      if(editor.state.doc!==state.doc || !editor.isEditable) return;
      const widths=Array.from({length:map.width},(_,j)=>{
        let a=j,b=j+1;
        while(a>0 && x[a]==null) a--;
        while(b<map.width && x[b]==null) b++;
        return Math.max(1,Math.round((x[b]-x[a])/(b-a)));
      });
      const change=Math.max(24-widths[i-1],Math.min(Math.round(delta),i<map.width?widths[i]-24:Infinity));
      widths[i-1]+=change;
      if(i<map.width) widths[i]-=change;
      const tr=editor.state.tr;
      for(const cell of cells) tr.setNodeAttribute(cell.pos,"colwidth",widths.slice(cell.left,cell.right));
      tr.setNodeAttribute(start-1,"fit","fixed");
      tr.setNodeAttribute(start-1,"width",widths.reduce((sum,w)=>sum+w,0)/cm/table.firstChild!.childCount);
      view.dispatch(tr);
    }});
  }
  return {left,right,columns,rows,cells};
}
