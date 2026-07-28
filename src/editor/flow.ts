import { Fragment, type Node as DocNode } from "@tiptap/pm/model";

// Only cut a table after all cells spanning that boundary have ended.
export function tablePlan(table:DocNode) {
  const ends:number[]=[];
  let through=0,headers=0;
  table.forEach((row,_,i)=>{
    let heading=true;
    row.forEach(cell=>{
      through=Math.max(through,i+Number(cell.attrs.rowspan||1));
      heading &&= cell.type.name==="tableHeader";
    });
    if((heading||row.attrs.section==="thead") && headers===i) headers++;
    if(through<=i+1 || i+1===table.childCount) ends.push(i+1);
  });
  if(table.attrs.repeatRows!=null) headers=Number(table.attrs.repeatRows);
  if(headers===table.childCount || !ends.includes(headers)) headers=0;
  return {headers,ends:ends.filter(end=>end>headers)};
}

export function tableSlice(table:DocNode,start:number,end:number,repeat:number) {
  const rows=table.content.content.slice(start,end);
  const content=Fragment.fromArray(start && repeat ? table.content.content.slice(0,repeat).concat(rows):rows);
  return start&&table.attrs.caption?table.type.create({...table.attrs,caption:null},content):table.copy(content);
}

// Find the last legal boundary that fits without rendering half the remaining
// table on every page. Test a small window, doubling until it overflows.
export function lastFittingRow(ends:number[],index:number,fits:(end:number)=>boolean) {
  let lo=index-1,span=8;
  for(;;) {
    const probe=Math.min(index+span-1,ends.length-1);
    if(!fits(ends[probe])) {
      let hi=probe-1;
      while(lo<hi) {
        const mid=lo+Math.ceil((hi-lo)/2);
        if(fits(ends[mid])) lo=mid; else hi=mid-1;
      }
      return lo;
    }
    if(probe===ends.length-1) return probe;
    lo=probe;
    span*=2;
  }
}

export function nextSlot(page:number,column:number,columns:number,kind="Column") {
  if(kind==="Continuous") return {page,column};
  if((kind==="Column" || kind==="New column") && column+1<columns) return {page,column:column+1};
  page++;
  if((kind==="Even Page" && page%2!==0)||(kind==="Odd Page" && page%2===0)) page++;
  return {page,column:0};
}

export function textCut(node:DocNode,limit:number) {
  const text=node.textBetween(0,node.content.size,""," ");
  if(limit>0 && /[\uD800-\uDBFF]/.test(text[limit-1])) limit--;
  if(!limit || /\s/.test(text[limit-1]) || /\s/.test(text[limit])) return limit;
  const boundary=text.lastIndexOf(" ",limit-1);
  return boundary>limit/2 ? boundary+1 : limit;
}
