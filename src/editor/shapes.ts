import {Node,type Editor} from "@tiptap/react";
import {NodeSelection} from "@tiptap/pm/state";
import type {DOMOutputSpec} from "@tiptap/pm/model";
import {cm} from "./tabStops";

const rect="M2 2H98V98H2Z",diamond="M50 1L99 50 50 99 1 50Z";
const oval="M2 50a48 48 0 1 0 96 0a48 48 0 1 0-96 0Z";
const plus="M38 4H62V38H96V62H62V96H38V62H4V38H38Z";
export const gallery:Record<string,Record<string,string>>={
  Lines:{Line:"M2 98L98 2","Straight Line":"M2 50H98","Arrow Line":"M2 50H98M80 30L98 50 80 70",Elbow:"M2 2H50V98H98",Curve:"M2 85C25 -120 75 220 98 15"},
  Rectangles:{Rectangle:rect,"Rounded Rectangle":"M16 2H84Q98 2 98 16V84Q98 98 84 98H16Q2 98 2 84V16Q2 2 16 2Z","Snip Corner":"M2 2H76L98 24V98H2Z"},
  "Basic Shapes":{Oval:oval,Triangle:"M50 2L98 98H2Z",Diamond:diamond,Hexagon:"M25 2H75L99 50 75 98H25L1 50Z",Heart:"M50 98Q-17 45 9 15Q27 -6 50 17Q73 -6 91 15Q117 45 50 98Z",Pentagon:"M50 1L99 39 80 98H20L1 39Z"},
  "Block Arrows":{"Right Arrow":"M2 30H58V2L98 50 58 98V70H2Z","Left Arrow":"M98 30H42V2L2 50 42 98V70H98Z","Up Arrow":"M30 98V42H2L50 2 98 42H70V98Z","Down Arrow":"M30 2V58H2L50 98 98 58H70V2Z",Chevron:"M2 2H55L98 50 55 98H2L44 50Z"},
  "Equation Shapes":{Plus:plus,Minus:"M3 39H97V61H3Z",Equal:"M3 24H97V42H3ZM3 58H97V76H3Z",Multiply:"M4 20L20 4 50 34 80 4 96 20 66 50 96 80 80 96 50 66 20 96 4 80 34 50Z"},
  Flowchart:{Process:rect,Decision:diamond,Terminator:oval,Data:"M23 2H99L77 98H1Z",Document:"M2 2H98V85C65 59 35 119 2 90Z"},
  "Stars and Banners":{Star:"M50 2L62 36 98 36 69 57 80 94 50 72 20 94 31 57 2 36 38 36Z",Sparkle:"M50 1Q54 46 99 50Q54 54 50 99Q46 54 1 50Q46 46 50 1Z",Banner:"M2 12H98L79 50 98 88H2L21 50Z"},
  Callouts:{"Speech Bubble":"M2 2H98V74H50L22 98 28 74H2Z","Right Callout":"M2 2H98V74H75L82 98 52 74H2Z"},
};
export const paths:Record<string,string>=Object.assign({},...Object.values(gallery));
export const defaults={kind:"Rectangle",groupId:"",w:4,h:2.5,x:0,y:0,angle:0,layer:1,wrap:"In Line with Text",position:"Left",
  fill:"#4472c4",paint:"Solid",image:"",stroke:"#203864",weight:1.5,dash:"Solid",effect:"None",
  text:"",ink:"#ffffff",art:"Normal",direction:"Horizontal",align:"Middle",link:""};
export type Shape=typeof defaults;
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const validColor=(s:string)=>/^#[a-f0-9]{6}$/i.test(s)||s==="none";
export const imagePattern=/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
export function normalize(attrs:Record<string,unknown>):Shape{
  const a={...defaults};
  for(const key of Object.keys(defaults) as (keyof Shape)[]){
    const v=attrs[key];
    if(typeof v===typeof defaults[key] && (typeof v!=="number" || Number.isFinite(v))) Object.assign(a,{[key]:v});
  }
  if(!Object.hasOwn(paths,a.kind)) a.kind="Rectangle";
  for(const key of ["fill","stroke","ink"] as const) if(!validColor(a[key])) a[key]=defaults[key];
  if(!imagePattern.test(a.image)) a.image="";
  if(!/^https?:\/\/[^\s]+$/i.test(a.link)) a.link="";
  a.w=clamp(a.w,.25,100);a.h=clamp(a.h,.25,100);
  a.weight=clamp(a.weight,0,20);
  a.layer=clamp(Math.round(a.layer),-10,10);
  return a;
}
let serial=0;
const svg=(name:string,attrs:Record<string,string|number>,...children:(DOMOutputSpec|string)[]):DOMOutputSpec=>
  ["http://www.w3.org/2000/svg "+name,attrs,...children];
export function shapeSVG(a:Shape):DOMOutputSpec{
  const id="ad-paint-"+(++serial);
  const width=a.w*cm,height=a.h*cm;
  const defs:DOMOutputSpec[]=[];
  if(a.paint==="Gradient") defs.push(svg("linearGradient",{id,x2:"0%",y2:"100%"},
    svg("stop",{offset:0,"stop-color":"white"}),svg("stop",{offset:1,"stop-color":a.fill})));
  if(a.paint==="Texture") defs.push(svg("pattern",{id,patternUnits:"userSpaceOnUse",width:10,height:10},
    svg("rect",{width:10,height:10,fill:a.fill}),svg("path",{d:"M0 10L10 0",stroke:"white",opacity:.45})));
  if(a.paint==="Picture" && a.image) defs.push(svg("pattern",{id,width:1,height:1,patternContentUnits:"objectBoundingBox"},
    svg("image",{href:a.image,width:1,height:1,preserveAspectRatio:"xMidYMid slice"})));
  const lines=Object.hasOwn(gallery.Lines,a.kind);
  const path=svg("path",{d:paths[a.kind],fill:lines?"none":defs.length?"url(#"+id+")":a.fill,
    stroke:a.stroke,"stroke-width":a.weight*96/72,"stroke-linejoin":"round","vector-effect":"non-scaling-stroke",
    "stroke-dasharray":a.dash==="Dashes"?"8 5":a.dash==="Dots"?"2 3":a.dash==="Dash Dot"?"8 3 2 3":"none",
    transform:"scale("+width/100+" "+height/100+")"});
  const vertical=a.direction!=="Horizontal";
  const rows=a.text.split("\n");
  const longest=rows.reduce((n,t)=>Math.max(n,t.length),1);
  const size=Math.min(18,(vertical?height:width)*1.4/longest,(vertical?width:height)/(rows.length*1.2));
  const extent=vertical?width:height;
  const y=height/2+(a.align==="Top"?size-extent/2:a.align==="Bottom"?extent/2-size-(rows.length-1)*size*1.1:-(rows.length-1)*size*.55);
  const text=svg("text",{fill:a.ink,"font-size":size,"font-family":"Segoe UI, sans-serif","font-weight":700,
    "text-anchor":"middle","dominant-baseline":"central","paint-order":"stroke",
    stroke:a.art==="Outline"?"#203864":"none","stroke-width":2,
    style:a.art==="Shadow"?"filter:drop-shadow(1px 2px 1px #333)":"",
    transform:"rotate("+(vertical?(a.direction==="Rotate 90°"?90:-90):0)+" "+width/2+" "+height/2+")"},
    ...rows.map((line,i)=>svg("tspan",{x:width/2,y:y+i*size*1.1},line)));
  return svg("svg",{xmlns:"http://www.w3.org/2000/svg",width,height,viewBox:"0 0 "+width+" "+height,
    preserveAspectRatio:"none",role:"img","aria-label":a.text||a.kind,overflow:"visible"},
    svg("defs",{},...defs),path,text);
}
export function transform(a:Shape){
  return "translate("+a.x+"cm,"+a.y+"cm) rotate("+a.angle+"deg)";
}
export const ShapeNode=Node.create({
  name:"shape",group:"block",atom:true,selectable:true,
  addAttributes:()=>Object.fromEntries(Object.entries(defaults).map(([key,value])=>[key,{default:value,rendered:false}])),
  parseHTML:()=>[{tag:"figure[data-ad-shape]",getAttrs:el=>{
    try{return normalize(JSON.parse(el.getAttribute("data-ad-shape")!));}catch{return false;}
  }}],
  renderHTML:({node})=>{
    const a=normalize(node.attrs);
    const floating=["In Front of Text","Behind Text"].includes(a.wrap);
    const side=a.position==="Right"?"right":"left";
    const style="width:"+a.w+"cm;height:"+(floating?0:a.h)+"cm;position:relative;z-index:"+
      (a.wrap==="Behind Text"?-1:a.layer)+";margin:0;"+(a.wrap==="Top and Bottom"?"clear:both;":"")+
      (a.wrap==="Square"?"float:"+side+";margin-"+(side==="left"?"right":"left")+":8px;":
        a.position==="Center"?"margin-inline:auto;":a.position==="Right"?"margin-left:auto;":"");
    const face:DOMOutputSpec=["div",{class:"ad-shape-face","data-effect":a.effect,
      style:"width:"+a.w+"cm;height:"+a.h+"cm;transform:"+transform(a)},shapeSVG(a)];
    return ["figure",{"data-ad-shape":JSON.stringify(a),style},a.link?["a",{href:a.link,target:"_blank",rel:"noopener noreferrer"},face]:face];
  },
});
export function selectedShape(e:Editor){
  const s=e.state.selection;
  return s instanceof NodeSelection && s.node.type.name==="shape"?normalize(s.node.attrs):null;
}
export function patchShape(e:Editor,patch:Partial<Shape>,pos=e.state.selection.from){
  if(!e.isEditable || e.state.doc.nodeAt(pos)?.type.name!=="shape") return;
  const tr=e.state.tr;
  const base=normalize(e.state.doc.nodeAt(pos)!.attrs);
  if(base.groupId){
    e.state.doc.descendants((node,other)=>{
      if(other===pos || node.type.name!=="shape" || node.attrs.groupId!==base.groupId) return;
      for(const key of ["x","y","angle","layer"] as const){
        if(patch[key]!=null && patch[key]!==base[key])
          tr.setNodeAttribute(other,key,node.attrs[key]+patch[key]!-base[key]);
      }
      for(const key of ["position","wrap","groupId"] as const)
        if(patch[key]!=null) tr.setNodeAttribute(other,key,patch[key]);
    });
  }
  for(const [key,value] of Object.entries(patch)) tr.setNodeAttribute(pos,key,value);
  e.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)));
}
const history=new WeakMap<Editor,string[]>();
export const recent=(e:Editor)=>history.get(e)??["Rectangle","Oval","Right Arrow","Star"];
export function addShape(e:Editor,kind:string){
  if(!e.isEditable) return;
  const node=e.schema.nodes.shape.create({kind});
  const tr=e.state.tr;
  if(selectedShape(e)) tr.insert(tr.selection.to,node);
  else tr.replaceSelectionWith(node);
  let pos=-1;
  tr.doc.descendants((n,p)=>{if(n===node) pos=p;});
  if(pos<0) return;
  history.set(e,[kind,...recent(e).filter(k=>k!==kind)].slice(0,6));
  e.view.dispatch(tr.setSelection(NodeSelection.create(tr.doc,pos)).scrollIntoView());
  e.view.focus();
}
