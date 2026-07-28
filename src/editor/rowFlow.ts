import { Fragment, type Node as DocNode } from "@tiptap/pm/model";
import { textCut } from "./flow";

export type RowPiece = { row:DocNode; from:number[]; to:number[] };

// Only used for groups that exceed an entire page. Clip the visible span,
// leaving the document and its cell positions untouched.
export function spanRows(table:DocNode,start:number,end:number) {
  type Slot={column:number;until:number;cell:DocNode};
  const active:Slot[]=[];
  const slots:Slot[][]=[],continued:Slot[][]=[];
  for(let i=start;i<end;i++) {
    continued.push(active.filter(slot=>slot.until>i));
    const row:Slot[]=[];
    let column=0;
    table.child(i).forEach(cell=>{
      while(active[column]?.until>i) column+=active[column].cell.attrs.colspan;
      const slot={column,cell,until:Math.min(end,i+cell.attrs.rowspan)};
      row.push(slot);
      active[column]=slot;
      column+=cell.attrs.colspan;
    });
    slots.push(row);
  }
  return (from:number,to:number,blanks?:number[])=>{
    const carry=continued[from-start];
    return slots.slice(from-start,to-start).map((own,index)=>{
      const visible=index?own:own.concat(carry).sort((a,b)=>a.column-b.column);
      const cells=visible.map((slot,k)=>{
        const {cell,until}=slot,empty=!own.includes(slot);
        const attrs={...cell.attrs,rowspan:Math.min(until,to)-from-index};
        if(empty) {
          blanks?.push(k);
          return cell.type.create({...attrs,extraAttrs:null},cell.type.schema.nodes.paragraph.create());
        }
        return cell.type.create(attrs,cell.content,cell.marks);
      });
      return table.child(from+index).copy(Fragment.fromArray(cells));
    });
  };
}

// Positions are relative to the original cell content. Never split a spanning
// group, an embedded object, or a row with an explicit keep-together rule.
export function splitTextRow(row:DocNode, fits:(part:DocNode,first:boolean)=>boolean) {
  const cells=row.content.content;
  if(row.attrs.rowHeight || /break-inside:\s*avoid/i.test(row.attrs.extraStyle) ||
    cells.some(c=>c.attrs.rowspan!==1)) return null;
  // Lists, media, nested tables and custom objects may move as whole blocks.
  // Never construct a partial tree for one of them, even during probes.
  const ranges=cells.map(cell=>{
    const atomic:{start:number;end:number}[]=[];
    cell.forEach((block,start)=>{
      if(!block.isTextblock || block.content.content.some(n=>!n.isText &&
        !["hardBreak","placeholder"].includes(n.type.name)))
        atomic.push({start,end:start+block.nodeSize});
    });
    return atomic;
  });
  const sizes=cells.map(c=>c.content.size);
  let from=cells.map(()=>0);
  const pieces:RowPiece[]=[];
  function slice(to:number[]) {
    return row.copy(Fragment.fromArray(cells.map((cell,i)=>
      from[i]===to[i] ? cell.copy(Fragment.from(cell.type.schema.nodes.paragraph.create())) : cell.cut(from[i],to[i]))));
  }
  while(from.some((n,i)=>n<sizes[i])) {
    const first=!pieces.length;
    const to=from.slice();
    for(const [i,cell] of cells.entries()) {
      let lo=from[i],hi=sizes[i];
      if(lo===hi) continue;
      while(lo<hi) {
        const mid=lo+Math.ceil((hi-lo)/2);
        const atom=ranges[i].find(r=>r.start<mid&&mid<r.end);
        to[i]=atom?.end??mid;
        if(fits(slice(to),first)) lo=to[i];
        else hi=atom?.start??mid-1;
      }
      if(lo<sizes[i]) {
        const at=cell.resolve(lo),index=at.index(0),offset=at.depth?at.before(1):lo;
        if(lo>offset) {
          const block=cell.child(index);
          const begin=Math.max(0,from[i]-offset-1);
          const cut=textCut(block.cut(begin),lo-offset-1-begin);
          lo=cut>0 ? offset+1+begin+cut : Math.max(offset,from[i]);
        }
      }
      to[i]=lo;
    }
    if(to.every((n,i)=>n===from[i])) return null;
    const part=slice(to);
    if(!fits(part,first)) return null;
    pieces.push({row:part,from,to});
    from=to;
  }
  return pieces;
}
