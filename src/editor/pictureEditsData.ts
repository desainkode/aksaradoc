import {maxInset,minInset} from "./cropGeometry";

export type Stroke={points:{x:number;y:number}[];radius:number;keep:boolean};
export type Segment={keep:boolean;x1:number;y1:number;x2:number;y2:number};
export const maxGuides=96;
export type Brush={guides?:Segment[];guideEdges?:boolean;marquee?:{l:number;t:number;r:number;b:number};size?:number;w:number;h:number;auto:boolean;softness:number;tolerance:number;all:boolean;seed:number;strokes:Stroke[]};

// Never replay unbounded pointer paths from an imported document.
export function readBrush(value:unknown):Brush|null{
  if(typeof value!=="string"||value.length>1024*1024)return null;
  try{
    const state:Brush=JSON.parse(value);
    const {w,h,auto,softness,tolerance,all,seed,strokes}=state;
    const valid=(v:number,max:number)=>Number.isInteger(v)&&v>=0&&v<max;
    if(state.guideEdges!==undefined&&typeof state.guideEdges!=="boolean")return null;
    if(state.guides!==undefined){
      if(!Array.isArray(state.guides)||state.guides.length>maxGuides)return null;
      for(const {keep,x1,y1,x2,y2} of state.guides)
        if(typeof keep!=="boolean"||![x1,y1,x2,y2].every(v=>valid(v,100001)))return null;
    }
    if(state.marquee!=null){
      const {l,t,r,b}=state.marquee;
      if(![l,t,r,b].every(v=>valid(v,100001))||l>=r||t>=b)return null;
    }
    if(state.size!=null&&(!valid(state.size,91)||state.size<3))return null;
    if(!valid(w,8193)||!valid(h,8193)||!w||!h||w*h>12000000||!valid(seed,w*h)||
      !valid(softness,101)||!valid(tolerance,161)||typeof auto!=="boolean"||typeof all!=="boolean"||
      !Array.isArray(strokes)||strokes.length>2048)return null;
    let budget=100000;
    for(const {points,radius,keep} of strokes){
      if(!Number.isFinite(radius)||radius<=0||radius>8192||typeof keep!=="boolean"||!Array.isArray(points)||!points.length)return null;
      for(let i=0;i<points.length;i++){
        const {x,y}=points[i],prev=points[i-1]||points[i];
        if(!valid(x,w)||!valid(y,h))return null;
        budget-=Math.max(1,Math.ceil(Math.hypot(x-prev.x,y-prev.y)/radius*2));
        if(budget<0)return null;
      }
    }
    return state;
  }catch{return null;}
}

// DrawingML srcRect percentages are signed thousandths of a percent.
// Negative offsets add transparent space outside the original image.
export function sides(value:unknown){
  if(typeof value!=="string"||!/^-?\d{1,10}(,-?\d{1,10}){3}$/.test(value))return null;
  const offsets=value.split(",").map(Number);
  const [l,t,r,b]=offsets;
  if(!offsets.some(Boolean)||l+r>=100000||t+b>=100000||offsets.some(n=>n<minInset||n>maxInset))return null;
  return {l,t,r,b};
}
export function cropSides(source:HTMLCanvasElement,value:unknown){
  const rect=sides(value);
  if(!rect)return source;
  const {width:w,height:h}=source;
  const width=w*(100000-rect.l-rect.r)/100000,height=h*(100000-rect.t-rect.b)/100000;
  const scale=Math.min(1,8192/width,8192/height,Math.sqrt(12000000/(width*height)));
  const result=document.createElement("canvas");
  result.width=Math.max(1,Math.round(width*scale));result.height=Math.max(1,Math.round(height*scale));
  // Intersect before drawing. Large negative offsets would otherwise ask
  // browsers to clip a source rectangle millions of pixels outside the bitmap.
  const axis=(size:number,start:number,end:number,out:number)=>{
    const span=100000-start-end;
    const from=Math.max(start,0),to=Math.min(100000,100000-end);
    const offset=(from-start)*out/span,extent=(to-from)*out/span;
    return {src:size*from/100000,length:size*(to-from)/100000,
      pos:extent<1?Math.min(out-1,Math.floor(offset)):offset,dest:Math.max(1,extent)};
  };
  const x=axis(w,rect.l,rect.r,result.width),y=axis(h,rect.t,rect.b,result.height);
  if(x.length>0&&y.length>0)
    result.getContext("2d")!.drawImage(source,x.src,y.src,x.length,y.length,x.pos,y.pos,x.dest,y.dest);
  return result;
}
