import { DOMSerializer, Fragment, type Node as DocNode } from "@tiptap/pm/model";
import { dimensions, type Settings } from "./workspace";
import type { useRunningParts } from "./runningParts";
import { spanRows, splitTextRow, type RowPiece } from "./rowFlow";
import { nextSlot, tablePlan, tableSlice, textCut, lastFittingRow } from "./flow";
import { layoutTabs } from "./tabStops";
import { contentsRows } from "./contents";
import { collectNotes, type Note } from "./notes";

type Band = Pick<ReturnType<typeof useRunningParts>["header"],"content">;
type Parts = {body:{schema:DocNode["type"]["schema"];state:{doc:DocNode}}|null;header:Band;footer:Band};
const px = 96 / 2.54;

function element(parent: HTMLElement, className: string) {
  const div = document.createElement("div");
  div.className = className;
  parent.appendChild(div);
  return div;
}

// Render at physical size, independently of editor zoom, selection and view mode.
export type Placement={el:HTMLElement;pos:number;start:number;end:number;repeat:number;page:number;piece?:RowPiece};
export function paginate(root: HTMLElement, s: Settings, parts: Parts, placements?:Placement[]) {
  root.replaceChildren();
  if (!parts.body) return { pages:0, oversized:false, starts:[] as number[] };
  const { width, height, margins:m } = dimensions(s);
  let doc = parts.body.state.doc;
  const headingPages=new Map<number,number>();
  const hasContents=doc.content.content.some(n=>n.type.name==="tableOfContents");
  const tocRows:HTMLElement[]=[];
  let notes=collectNotes(doc);
  // A copied slice can reuse the same immutable node at two positions. Give
  // each occurrence its own identity for the serializer's numbering lookup.
  if(new Set(notes.map(item=>item.node)).size!==notes.length) {
    doc=parts.body.schema.nodeFromJSON(doc.toJSON());
    notes=collectNotes(doc);
  }
  const noteByNode=new Map(notes.map(item=>[item.node,item]));
  const footnotes=new Map(notes.filter(n=>n.kind==="footnote").map(n=>[n.label,n]));
  const base=DOMSerializer.fromSchema(parts.body.schema);
  const serializer=new DOMSerializer({...base.nodes,noteReference:node=>{
    const item=noteByNode.get(node)!;
    return ["span",{"data-note-kind":item.kind,"data-label":item.label}];
  }},base.marks);
  const starts:number[] = [];
  let count=0, oversized=false;
  let columns:HTMLElement[]=[];
  let col=0;
  const headerFields:HTMLElement[]=[];
  let reserveNotes=()=>{};
  function noteRow(parent:HTMLElement,item:Note) {
    const row=element(parent,"note-row");
    element(row,"note-label").textContent=item.label;
    element(row,"note-text").textContent=item.text;
    return row;
  }

  function newPage() {
    const page=element(root,"print-page");
    const n=++count;
    const reverse=s.mirrored && n%2===0;
    const left=(reverse?m.right:m.left)+"cm", right=(reverse?m.left:m.right)+"cm";
    Object.assign(page.style,{width:width+"cm",height:height+"cm"});
    const first=n===1 || starts.includes(n);
    function band(part:"header"|"footer",edge:number) {
      const top=part==="header";
      const content=parts[part].content(n,starts);
      const number=s.number===(top?"Top":"Bottom") && !(first && s.differentFirst);
      if(!number && !content?.textContent && !content?.firstChild?.content.size && (content?.childCount??0)<=1 && (!content || content.firstChild?.type.name==="paragraph")) return 0;
      const box=element(page,"print-band");
      Object.assign(box.style,{left,right,[top?"top":"bottom"]:edge+"cm"});
      const text=element(box,"running-text");
      if(content) text.append(DOMSerializer.fromSchema(content.type.schema).serializeFragment(content.content));
      for(const span of text.querySelectorAll<HTMLElement>("[field]")) {
        if(span.getAttribute("field")==="pages") headerFields.push(span);
        span.textContent=String(n);
        span.removeAttribute("field");
      }
      if(number) element(box,"print-number").textContent=String(n);
      return edge*px+box.offsetHeight+5;
    }
    const top=Math.max(m.top*px,band("header",s.headerEdge));
    const bottom=Math.max(m.bottom*px,band("footer",s.footerEdge));
    const body=element(page,"print-body");
    if(footnotes.size) {
      const box=element(page,"note-footnotes");
      Object.assign(box.style,{left,right,bottom:bottom+"px"});
      let previous="";
      // Recompute the available height for trial fragments as well as committed
      // ones. A reference that moves to another page takes its note with it.
      reserveNotes=()=>{
        const labels=new Set(Array.from(body.querySelectorAll<HTMLElement>('[data-note-kind="footnote"]'),
          el=>el.dataset.label!));
        const key=Array.from(labels).join(",");
        if(key===previous) return;
        previous=key;
        box.replaceChildren();
        for(const label of labels) noteRow(box,footnotes.get(label)!);
        body.style.bottom=(bottom+box.offsetHeight)+"px";
      };
    }
    Object.assign(body.style,{left,right,top:top+"px",bottom:bottom+"px",gap:s.columnGap+"cm",
      gridTemplateColumns:s.columnStyle==="Left"?"1fr 2fr":s.columnStyle==="Right"?"2fr 1fr":
        "repeat("+s.columns+",minmax(0,1fr))"});
    if(height*px-top-bottom<20) oversized=true;
    columns=Array.from({length:s.columns},()=>{
      const column=element(body,"aksara-body print-column");
      column.style.hyphens=s.hyphen?"auto":"manual";
      return column;
    });
    col=0;
  }
  function advance(kind="Column") {
    reserveNotes();
    const next=nextSlot(count,col,s.columns,kind);
    if(["Next Page","Odd Page","Even Page"].includes(kind)) starts.push(next.page);
    while(count<next.page) newPage();
    col=next.column;
  }
  function place(node:DocNode) {
    const box=columns[col];
    const el=serializer.serializeNode(node) as HTMLElement;
    if(node.isTextblock && !node.content.size) el.append(document.createElement("br"));
    for(const empty of el.querySelectorAll("p:empty")) empty.append(document.createElement("br"));
    if(el.localName==="img"){
      el.style.maxHeight=Math.max(1,box.clientHeight-2)+"px";
      el.style.objectFit="contain";
    }
    box.appendChild(el);
    layoutTabs(el);
    return el;
  }
  function fits() {
    reserveNotes();
    const boxes=footnotes.size ? columns : [columns[col]];
    return boxes.every(box=>box.scrollHeight<=box.clientHeight+1 && box.scrollWidth<=box.clientWidth+1);
  }
  // Split text at word boundaries where possible. Keep marks and table/list structure.
  function fragment(node:DocNode, start:number, end:number) {
    if(node.isTextblock) return node.cut(start,end);
    const cut=node.copy(Fragment.fromArray(node.content.content.slice(start,end)));
    if(start && node.type.name==="orderedList")
      return node.type.create({...node.attrs,start:(node.attrs.start||1)+start},cut.content,node.marks);
    return cut;
  }
  function flow(original:DocNode,pos:number) {
    let start=0;
    let offset=0;
    function record(el:HTMLElement,end:number,repeat=0,piece?:RowPiece) {
      reserveNotes();
      if(original.type.name==="heading" && !start) headingPages.set(pos,count);
      if(hasContents && !original.isTextblock && original.childCount) {
        for(let i=start;i<end;i++) {
          const child=original.child(i);
          if(child.type.name==="heading") headingPages.set(pos+1+offset,count);
          else child.descendants((nested,at)=>{
            if(nested.type.name==="heading") headingPages.set(pos+2+offset+at,count);
            return !nested.isTextblock;
          });
          offset+=child.nodeSize;
        }
      }
      placements?.push({el,pos,start,end,repeat,page:count,piece});
      start=end;
    }
    if(original.type.name==="tableOfContents") {
      for(const row of contentsRows(doc,original.attrs.depth)) {
        columns[col].append(row);
        if(!fits() && row.previousElementSibling) {
          row.remove();
          advance();
          columns[col].append(row);
        }
        if(!fits()) oversized=true;
        if(row.dataset.heading) tocRows.push(row);
        record(row,start+1);
      }
      return;
    }
    if(original.type.name==="table") {
      const {headers,ends}=tablePlan(original);
      if(/break-inside:\s*avoid/i.test(String(original.attrs.extraStyle))&&columns[col].childElementCount){
        const probe=place(original),ok=fits();probe.remove();if(!ok)advance();
      }
      let index=0, sameColumn=false;
      while(index<ends.length) {
        let repeat=start && !sameColumn?headers:0;
        sameColumn=false;
        function placeRows(end:number){
          const el=place(tableSlice(original,start,end,repeat)) as HTMLTableElement;
          if(start && !repeat) el.dataset.continued="true";
          if(end<original.childCount) el.dataset.partial="true";
          if(start && (start-repeat)%2 && el.dataset.options?.split(" ").includes("rows")){
            for(let i=repeat;i<el.rows.length;i++){
              el.rows[i].dataset.stripe=i%2===0?"on":"off";
            }
          }
          return el;
        }
        function test(end:number) {
          const el=placeRows(end);
          const ok=fits();
          el.remove();
          return ok;
        }
        let lo=lastFittingRow(ends,index,test);
        if(lo<index) {
          if(col || columns[col].childElementCount) {advance();continue;}
          const end=ends[index],bodyStart=start||headers;
          if(end>bodyStart+1) {
            const windowRows=spanRows(original,bodyStart,end);
            const limits=Array.from({length:end-bodyStart},(_,i)=>bodyStart+i+1);
            const heading=original.content.content.slice(0,headers);
            const showWindow=(from:number,to:number)=>{
              const blanks:number[]=[];
              const rows=heading.concat(windowRows(from,to,blanks));
              const attrs=from===headers?original.attrs:{...original.attrs,caption:null};
              const el=place(original.type.create(attrs,rows)) as HTMLTableElement;
              if(placements) for(const k of blanks) el.rows[headers].cells[k].dataset.flowBlank="true";
              return el;
            };
            // Plan before committing any placement so an indivisible cell can
            // fall back to the existing overflow warning without copying rows.
            const boundaries:number[]=[];
            let from=bodyStart;
            while(from<end) {
              const best=lastFittingRow(limits,from-bodyStart,to=>{
                const el=showWindow(from,to),ok=fits();
                el.remove();
                return ok;
              });
              if(best<from-bodyStart) break;
              from=limits[best];
              boundaries.push(from);
            }
            if(from===end) {
              for(const [i,to] of boundaries.entries()) {
                if(i) advance();
                const el=showWindow(start||headers,to);
                if(to<original.childCount) el.dataset.partial="true";
                if(!fits()) oversized=true;
                record(el,to,start?headers:0);
              }
              index++;
              sameColumn=true;
              continue;
            }
          }
          if(end===bodyStart+1) {
            const group=tableSlice(original,start,end,repeat);
            function show(row:DocNode,first:boolean) {
              const rows=group.content.content.slice(0,-1).concat(row);
              const attrs=first?group.attrs:{...group.attrs,caption:null};
              return place(group.type.create(attrs,rows));
            }
            const pieces=splitTextRow(original.child(bodyStart),(row,first)=>{
              const probe=show(row,first),ok=fits();
              probe.remove();
              return ok;
            });
            if(pieces?.length) {
              for(const [i,piece] of pieces.entries()) {
                if(i) advance();
                const el=show(piece.row,!i);
                if(!fits()) oversized=true;
                if(i+1<pieces.length || end<original.childCount) el.dataset.partial="true";
                if(i+1===pieces.length) record(el,end,repeat,piece);
                else placements?.push({el,pos,start,end,repeat,page:count,piece});
              }
              index++;
              sameColumn=true;
              continue;
            }
          }
          // A tall row must not hide every row that follows it.
          repeat=0;
          lo=index;
          if(!test(ends[lo])) oversized=true;
        }
        record(placeRows(ends[lo]),ends[lo],repeat);
        index=lo+1;
        if(index<ends.length) advance();
      }
      return;
    }
    let node=original;
    while(true) {
      const el=place(node);
      if(fits()) return record(el,start+(node.isTextblock?node.content.size:node.childCount));
      el.remove();
      const canSplit=node.isTextblock || ["orderedList","bulletList"].includes(node.type.name);
      if((node.attrs.keepLines==="1"||/break-inside:\s*avoid/i.test(String(node.attrs.extraStyle)))&&columns[col].childElementCount){advance();continue}
      const length=node.isTextblock?node.content.size:node.childCount;
      let low=0,high=canSplit?length-1:0;
      while(low<high) {
        const mid=Math.ceil((low+high)/2);
        const test=place(fragment(node,0,mid));
        if(fits()) low=mid; else high=mid-1;
        test.remove();
      }
      if(low && node.isTextblock) {
        low=textCut(node,low);
      }
      // Use measured line boxes only when the author specifies widow/orphan constraints.
      if(low&&node.isTextblock&&(node.attrs.widows==="1"||/widows|orphans/.test(String(node.attrs.extraStyle)))){
        const probe=place(node),range=document.createRange();
        range.selectNodeContents(probe);
        const lines=Array.from(new Set(Array.from(range.getClientRects(),r=>Math.round(r.top))));
        const orphan=Math.min(100,parseInt(probe.style.orphans)||(node.attrs.widows==="1"?2:1));
        const widow=Math.min(100,parseInt(probe.style.widows)||(node.attrs.widows==="1"?2:1));
        probe.remove();
        if(lines.length){
          const lineCount=(n:number)=>{
            const el=place(fragment(node,0,n));range.selectNodeContents(el);
            const count=new Set(Array.from(range.getClientRects(),r=>Math.round(r.top))).size;
            el.remove();return count;
          };
          let min=0,max=low;
          while(min<max){
            const mid=Math.ceil((min+max)/2);
            if(lineCount(mid)<=lines.length-widow)min=mid;else max=mid-1;
          }
          if(min&&lineCount(min)>=orphan)low=textCut(node,min);
          else if(columns[col].childElementCount)low=0;
        }
      }
      if(low>0) {
        record(place(fragment(node,0,low)),start+low);
        node=fragment(node,low,length);
      } else if(!col && !columns[col].childElementCount) {
        record(place(node),start+length);
        oversized=true;
        return;
      }
      advance();
    }
  }
  newPage();
  let pageAfter=false;
  doc.forEach((node,pos,index)=>{
    if(node.type.name!=="pageBreak"){
      const style=String(node.attrs.extraStyle??"");
      if((pageAfter||node.attrs.pageBefore==="1"||/break-before:\s*(always|page)/i.test(style))&&columns[col].childElementCount)advance("Page");
      const next=doc.maybeChild(index+1);
      if(next?.isTextblock&&(node.attrs.keepNext==="1"||/break-after:\s*avoid/i.test(style))&&columns[col].childElementCount){
        const first=place(node),second=place(next.cut(0,Math.min(1,next.content.size)));
        const ok=fits();first.remove();second.remove();if(!ok)advance();
      }
      pageAfter=/break-after:\s*(always|page)/i.test(style);
      return flow(node,pos);
    }
    pageAfter=false;
    const kind=node.attrs.kind;
    placements?.push({el:columns[col],pos,start:0,end:0,repeat:0,page:count});
    advance(kind);
  });
  const endnotes=notes.filter(n=>n.kind==="endnote");
  endnotes.forEach((note,index)=>{
    const group=element(columns[col],"note-endnote");
    if(!index) element(group,"note-heading").textContent="Catatan Akhir";
    noteRow(group,note);
    if(!fits() && (col || group.previousElementSibling)) {
      group.remove();
      advance();
      columns[col].append(group);
    }
    if(!fits()) oversized=true;
  });
  for(const row of tocRows) {
    const page=headingPages.get(Number(row.dataset.heading));
    row.querySelector(".toc-number")!.textContent=page ? String(page) : "";
  }
  for(const span of headerFields) span.textContent=String(count);
  for(const box of root.querySelectorAll<HTMLElement>(".print-column")) {
    if(s.vertical!=="Top") {
      box.style.display="flex";
      box.style.flexDirection="column";
      box.style.justifyContent=({"Center":"center","Bottom":"flex-end","Justified":"space-between"} as Record<string,string>)[s.vertical];
    }
  }
  for(const stop of root.querySelectorAll<HTMLElement>("[data-stop]")) {
    const parent=stop.parentElement!;
    const range=document.createRange();
    range.setStartAfter(stop);
    range.setEnd(parent,parent.childNodes.length);
    const ratio=stop.dataset.stop==="Right"?1:0.5;
    const width=(parent.clientWidth-range.getBoundingClientRect().width)*ratio;
    const x=stop.getBoundingClientRect().left-parent.getBoundingClientRect().left;
    stop.style.width=Math.max(0,stop.dataset.stop==="Left"?48-x:width-x-1)+"px";
  }
  return {pages:count,oversized,starts};
}

export function printStyle(s:Settings) {
  const {width,height}=dimensions(s);
  return `@media print {
    @page { size: ${width}cm ${height}cm; margin: 0; }
    html, body { margin: 0 !important; padding: 0 !important; height: auto !important;
      width: auto !important; overflow: visible !important; background: white !important; }
    body > :not(.aksara-print-root) { display:none !important }
    .aksara-print-root, .aksara-print-root .print-pages {
      position: static !important; display:block !important; width:auto !important;
      height:auto !important; overflow:visible !important; padding:0 !important; margin:0 !important;
      background:white !important;
    }
    .aksara-print-root .print-controls { display:none !important }
    .aksara-print-root .print-page { margin:0 !important; box-shadow:none !important;
      break-after:page; break-inside:avoid; print-color-adjust:exact; }
    .aksara-print-root .print-page:last-child { break-after:auto }
  }`;
}
