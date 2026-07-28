import type {IContext} from "docx";
import {readBrush,type Brush,type Stroke,type Segment} from "../pictureEditsData";

// Office represents a brush path as line segments in 1/1000ths of a percent.
// Keep the original path and its radius separately for AksaraDoc.

const percent=(pixel:number,extent:number)=>Math.round(pixel*100000/extent);
export function segments(brush:Brush){
  const marks:Segment[]=[];
  for(const {keep,points} of brush.strokes){
    let start=points[0];
    for(let i=Math.min(1,points.length-1);i<points.length;i++){
      const end=points[i];
      if(i<points.length-1&&Math.hypot(end.x-start.x,end.y-start.y)<1)continue;
      marks.push({keep,x1:percent(start.x,brush.w),y1:percent(start.y,brush.h),
        x2:percent(end.x,brush.w),y2:percent(end.y,brush.h)});
      start=end;
    }
  }
  return marks.sort((a,b)=>Number(b.keep)-Number(a.keep));
}

export function wordLayer(brush:Brush,id:string){
  const marks=segments(brush).concat(brush.guides??[]).sort((a,b)=>Number(b.keep)-Number(a.keep))
    .map(({keep,x1,y1,x2,y2})=>({
    [keep?"a14:foregroundMark":"a14:backgroundMark"]:{_attr:{x1,y1,x2,y2}},
  }));
  const {l=0,t=0,r=100000,b=100000}=brush.marquee??{};
  const area={l,t,r,b};
  const effect={"a14:backgroundRemoval":[{_attr:area},...marks]};
  const layer={"a14:imgLayer":[{_attr:{"r:embed":id}},{"a14:imgEffect":[effect]}]};
  const props={"a14:imgProps":[{_attr:{"xmlns:a14":"http://schemas.microsoft.com/office/drawing/2010/main"}},layer]};
  return {"a:extLst":[{"a:ext":[{_attr:{uri:"{BEBA8EAE-BF5A-486C-A8C5-ECC9F3942E4B}"}},props]}]};
}

export class OriginalPicture{
  private readonly linked=new WeakSet<IContext["viewWrapper"]["Relationships"]>();
  constructor(private readonly number:number,private readonly source:string,private readonly brush:Brush){}
  attach(context:IContext){
    const rels=context.viewWrapper.Relationships;
    const id="Original"+this.number;
    if(!this.linked.has(rels)){
      const type=this.source.startsWith("data:image/jpeg")?"jpg":"png";
      const fileName="background"+this.number+"."+type;
      const data=Uint8Array.from(atob(this.source.split(",")[1]),c=>c.charCodeAt(0));
      const {w:x,h:y}=this.brush;
      context.file.Media.addImage(fileName,{fileName,type,data,transformation:{pixels:{x,y},emus:{x:x*9525,y:y*9525}}});
      // The Word effect layer uses the Office original-image relationship.
      // docx types only enumerate its built-in relationship types.
      const media=context.file.Media.Entries.find(([key])=>key===fileName)![1];
      const relation="http://schemas.microsoft.com/office/2007/relationships/hdphoto";
      rels.addRelationship(id,relation as Parameters<typeof rels.addRelationship>[1],"media/"+media.fileName);
      this.linked.add(rels);
    }
    return wordLayer(this.brush,"rId"+id);
  }
}

export function updatedBrush(state:string,effect:Element){
  const brush=readBrush(state)!;
  const read=(el:Element,k:string)=>Number(el.getAttribute(k));
  const marks:Segment[]=[];
  // Generated guides must not become new brush strokes on round trip.
  // If a guide was deleted in Word, leave it deleted on the next export.
  const key=(m:Segment)=>[m.keep,m.x1,m.y1,m.x2,m.y2].join(",");
  const guides=new Set(brush.guides?.map(key));
  const retained:Segment[]=[];
  for(const node of Array.from(effect.childNodes)){
    if(node.nodeType!==1)continue;
    const el=node as Element;
    if(!["foregroundMark","backgroundMark"].includes(el.localName))continue;
    const coords=["x1","y1","x2","y2"].map(k=>read(el,k));
    if(!coords.every(n=>Number.isInteger(n)&&n>=0&&n<=100000)||marks.length>=100000)return state;
    const [x1,y1,x2,y2]=coords;
    const mark={keep:el.localName==="foregroundMark",x1,y1,x2,y2};
    if(guides.delete(key(mark)))retained.push(mark);
    else marks.push(mark);
  }
  if(brush.guides&&guides.size)brush.guides=retained;
  const original=segments(brush);
  if(JSON.stringify(original)!==JSON.stringify(marks)){
    const strokes:Stroke[]=[];
    // Keep the brush radius on unmodified segments, which Word stores only as centerlines.
    const widths=new Map<string,number>();
    for(const stroke of brush.strokes){
      for(const segment of segments({...brush,strokes:[stroke]}))widths.set(JSON.stringify(segment),stroke.radius);
    }
    const point=(x:number,y:number)=>({x:Math.min(brush.w-1,Math.round(x*brush.w/100000)),y:Math.min(brush.h-1,Math.round(y*brush.h/100000))});
    for(const {keep,x1,y1,x2,y2} of marks){
      const start=point(x1,y1),end=point(x2,y2),last=strokes.at(-1);
      const radius=widths.get(JSON.stringify({keep,x1,y1,x2,y2}))??Math.max(1,brush.w/100);
      const prev=last?.points.at(-1);
      if(last?.keep===keep&&last.radius===radius&&prev?.x===start.x&&prev.y===start.y)last.points.push(end);
      else strokes.push({keep,radius,points:x1===x2&&y1===y2?[start]:[start,end]});
    }
    brush.strokes=strokes;
  }
  const [l,t,r,b]=["l","t","r","b"].map(k=>read(effect,k));
  if(l||t||r!==100000||b!==100000)brush.marquee={l,t,r,b};
  else delete brush.marquee;
  const next=JSON.stringify(brush);
  return readBrush(next)?next:state;
}
