import type { Editor } from "@tiptap/react";
import { CellSelection, selectedRect, splitCell, type Rect } from "@tiptap/pm/tables";
import { TextSelection, type Transaction } from "@tiptap/pm/state";
import { Fragment, type Node } from "@tiptap/pm/model";
import { cm } from "./tabStops";
import { sides } from "./tableFormat";

type Patch=Record<string,unknown>;
export function current(e:Editor){
  const r=selectedRect(e.state);
  const pos=r.tableStart+r.map.map[r.top*r.map.width+r.left];
  const rows:number[]=[];
  r.table.forEach((_,off)=>rows.push(r.tableStart+off));
  return {...r,pos,rows,cell:e.state.doc.nodeAt(pos)!};
}
export function selectCells(e:Editor,kind:string){
  const r=current(e), {width,height,map}=r.map;
  const row=kind==="Row" || kind==="Table", col=kind==="Column" || kind==="Table";
  const start=(col?0:r.top)*width+(row?0:r.left);
  const end=(col?height-1:r.bottom-1)*width+(row?width-1:r.right-1);
  const {doc,tr}=e.state;
  e.view.dispatch(tr.setSelection(CellSelection.create(doc,r.tableStart+map[start],r.tableStart+map[end])));
}
function patch(tr:Transaction,pos:number,attrs:Patch){
  for(const [key,value] of Object.entries(attrs)) tr.setNodeAttribute(pos,key,value);
}
export function tableAttrs(e:Editor,attrs:Patch){
  const tr=e.state.tr;
  patch(tr,current(e).tableStart-1,attrs);
  e.view.dispatch(tr);
}
export function cells(e:Editor,attrs:Patch|((r:Rect)=>Patch),all=false){
  const r=current(e), tr=e.state.tr;
  for(const off of all?new Set(r.map.map):r.map.cellsInRect(r)){
    patch(tr,r.tableStart+off,typeof attrs==="function"?attrs(r.map.findCell(off)):attrs);
  }
  e.view.dispatch(tr);
}
export function borders(e:Editor,kind:string,pen:string,color:string){
  const r=current(e);
  if(kind.startsWith("Diagonal")){
    const dir=kind.endsWith("Up")?"up":"down";
    cells(e,{diagonal:pen==="none"?null:(r.cell.attrs.diagonal && !r.cell.attrs.diagonal.startsWith(dir)?"both":dir)+" "+color});
    return;
  }
  const tr=e.state.tr;
  const {width,height,map}=r.map;
  for(const off of r.map.cellsInRect(r)){
    const b=r.map.findCell(off);
    const pos=r.tableStart+off;
    if(kind==="No Border") tr.setNodeAttribute(pos,"diagonal",null);
    sides.forEach((side,i)=>{
      const outside=b[side]===r[side];
      const horizontal=i%2===0;
      if(!(kind==="All Borders" || kind==="No Border" || (outside && (kind==="Outside Borders" ||
        kind.toLowerCase().startsWith(side) || (kind==="Horizontal Line" && side==="bottom"))) ||
        (!outside && (kind==="Inside Borders" || kind===(horizontal?"Inside Horizontal":"Inside Vertical"))))) return;
      const value=kind==="No Border"?"none":pen;
      tr.setNodeAttribute(pos,"edge"+side,value);
      const across=b[side]-(i===0||i===3?1:0);
      if(across<0 || across>=(horizontal?height:width)) return;
      for(let j=horizontal?b.left:b.top;j<(horizontal?b.right:b.bottom);j++){
        const neighbor=map[horizontal?across*width+j:j*width+across];
        tr.setNodeAttribute(r.tableStart+neighbor,"edge"+sides[(i+2)%4],value);
      }
    });
  }
  e.view.dispatch(tr);
}

export function sizes(e:Editor,scale:number){
  const r=current(e);
  const box=(pos:number)=>(e.view.nodeDOM(pos) as HTMLElement).getBoundingClientRect();
  const widths=Array.from({length:r.map.width},(_,i)=>{
    const off=r.map.map[i],node=r.table.nodeAt(off)!;
    return node.attrs.colwidth?.[i-r.map.findCell(off).left] ||
      Math.round(box(r.tableStart+off).width/scale/node.attrs.colspan)||76;
  }) as number[];
  const heights=r.rows.map((pos,i)=>{
    const off=r.map.map[i*r.map.width];
    return Math.round(box(r.tableStart+off).height/scale/r.table.nodeAt(off)!.attrs.rowspan) ||
      Number(r.table.child(i).attrs.rowHeight)||32;
  });
  return {...r,widths,heights};
}

export function resize(e:Editor,widths?:number[],heights?:number[],fit="fixed"){
  const r=current(e),tr=e.state.tr;
  if(widths){
    for(const off of new Set(r.map.map)){
      const b=r.map.findCell(off);
      tr.setNodeAttribute(r.tableStart+off,"colwidth",fit==="fixed"?widths.slice(b.left,b.right):null);
    }
    patch(tr,r.tableStart-1,{fit,columns:null,width:widths.reduce((a,b)=>a+b,0)/cm/r.table.firstChild!.childCount});
  }
  heights?.forEach((h,i)=>tr.setNodeAttribute(r.rows[i],"rowHeight",h));
  e.view.dispatch(tr);
}

function replace(e:Editor,nodes:Node[]){
  const {tableStart,table}=current(e);
  const tr=e.state.tr.replaceWith(tableStart-1,tableStart-1+table.nodeSize,nodes);
  e.view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(tableStart-1))));
}
export function splitTable(e:Editor){
  const {top,table}=current(e);
  if(!top) return;
  const rows=table.content.content;
  replace(e,[table.copy(Fragment.fromArray(rows.slice(0,top))),e.schema.nodes.paragraph.create(),
    table.copy(Fragment.fromArray(rows.slice(top)))]);
}
export function canSplit(e:Editor){
  const {top,map}=current(e);
  return top>0 && map.map.slice(top*map.width,(top+1)*map.width).every(off=>map.findCell(off).top===top);
}

// Add a grid line through the selected cell. Other cells span the new line.
export function divide(e:Editor,vertical:boolean){
  const r=current(e);
  if(r.cell.attrs.rowspan>1 || r.cell.attrs.colspan>1) return splitCell(e.state,e.view.dispatch);
  const rows:Node[]=[];
  const extra=r.cell.type.createAndFill({...r.cell.attrs,colwidth:null})!;
  r.table.forEach((row,offset,index)=>{
    const children:Node[]=[];
    row.forEach((node,cellOffset)=>{
      const off=offset+1+cellOffset,b=r.map.findCell(off);
      const hit=vertical?b.left<=r.left && b.right>r.left:b.top<=r.top && b.bottom>r.top;
      const target=r.tableStart+off===r.pos;
      const attrs:Record<string,any>={...node.attrs,colwidth:null};
      if(hit && !target) attrs[vertical?"colspan":"rowspan"]++;
      children.push(node.type.create(attrs,node.content));
      if(target && vertical) children.push(extra);
    });
    rows.push(row.copy(Fragment.fromArray(children)));
    if(!vertical && index===r.top) rows.push(row.type.create(null,[extra]));
  });
  replace(e,[r.table.type.create({...r.table.attrs,fit:"window"},rows)]);
}
export function sortTable(e:Editor,column:number,descending:boolean,header:boolean){
  const {table}=current(e);
  const rows=table.content.content.slice();
  const first=header?rows.shift():null;
  const compare=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"});
  rows.sort((a,b)=>(descending?-1:1)*compare.compare(a.child(column).textContent,b.child(column).textContent));
  if(first) rows.unshift(first);
  replace(e,[table.copy(Fragment.fromArray(rows))]);
}
export function convert(e:Editor,separator:string){
  const {table}=current(e);
  replace(e,table.content.content.flatMap(row=>{
    const text=row.content.content.map(c=>c.textContent).join(separator);
    return text.split("\n").map(t=>e.schema.nodes.paragraph.create(null,t?e.schema.text(t):null));
  }));
}
export function formula(e:Editor,op:string,dir:string){
  const r=current(e);
  const vertical=dir==="ABOVE" || dir==="BELOW";
  const indices=r.map.map.filter((_,i)=>{
    const y=Math.floor(i/r.map.width),x=i%r.map.width;
    return vertical?x===r.left && (dir==="ABOVE"?y<r.top:y>=r.bottom):
      y===r.top && (dir==="LEFT"?x<r.left:x>=r.right);
  });
  const values=Array.from(new Set(indices),off=>r.table.nodeAt(off)!.textContent.trim())
    .filter(Boolean).map(Number).filter(Number.isFinite);
  const total=values.reduce((a,b)=>a+b,0);
  const result=op==="COUNT"?values.length:!values.length?0:op==="AVERAGE"?total/values.length:
    op==="MAX"?Math.max(...values):op==="MIN"?Math.min(...values):total;
  const p=e.schema.nodes.paragraph.create(null,e.schema.text(String(Number(result.toFixed(8)))));
  const tr=e.state.tr.replaceWith(r.pos+1,r.pos+r.cell.nodeSize-1,p);
  e.view.dispatch(tr.setSelection(TextSelection.create(tr.doc,r.pos+2+p.content.size)));
}

