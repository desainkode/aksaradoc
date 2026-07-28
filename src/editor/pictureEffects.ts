import {cropSides} from "./pictureEditsData";
// Pixel edits stay in the browser. A shape and a projection are always rendered
// from the same unprojected source, not from the previous preview.
export const crops={
  Oval:"ellipse(50% 50% at 50% 50%)",
  Rounded:"inset(0 round 15%)",
  Diamond:"polygon(50% 0%,100% 50%,50% 100%,0% 50%)",
  Triangle:"polygon(50% 0%,100% 100%,0% 100%)",
  Hexagon:"polygon(25% 0%,75% 0%,100% 50%,75% 100%,25% 100%,0% 50%)",
  Octagon:"polygon(30% 0%,70% 0%,100% 30%,100% 70%,70% 100%,30% 100%,0% 70%,0% 30%)",
  Star:"polygon(50% 0%,62% 35%,100% 38%,70% 61%,80% 100%,50% 78%,20% 100%,30% 61%,0% 38%,38% 35%)",
  Arrow:"polygon(0% 25%,60% 25%,60% 0%,100% 50%,60% 100%,60% 75%,0% 75%)",
};
export const projections={
  "Perspective Left":[-32,0],"Perspective Right":[32,0],
  "Perspective Above":[0,-32],"Perspective Below":[0,32],
  "Isometric Left":[-35,24],"Isometric Right":[35,24],
};
export type Crop=keyof typeof crops;
export type Projection=keyof typeof projections | `custom:${number},${number},${number}`;
export function camera(view:unknown){
  if(typeof view!=="string")return null;
  if(Object.hasOwn(projections,view)){
    const [y,x]=projections[view as keyof typeof projections];
    return {x,y,depth:4};
  }
  if(!/^custom:-?\d{1,2},-?\d{1,2},\d{1,2}$/.test(view))return null;
  const [y,x,depth]=view.slice(7).split(",").map(Number);
  return Math.abs(x)<=80&&Math.abs(y)<=80&&depth<=48?{x,y,depth}:null;
}
export const validKey=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{6}$/i.test(v);
export function keyColor(source:HTMLCanvasElement,key:string) {
  const ctx=source.getContext("2d")!;
  const data=ctx.getImageData(0,0,source.width,source.height);
  const p=data.data,color=parseInt(key,16);
  for(let j=0;j<p.length;j+=4)if(((p[j]<<16)|(p[j+1]<<8)|p[j+2])===color)p[j+3]=0;
  ctx.putImageData(data,0,0);
}

function canvas(w:number,h:number) {
  const el=document.createElement("canvas");
  el.width=w;el.height=h;
  return el;
}
export async function decodePicture(src:string) {
  if(!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(src))
    throw Error("Insert a local image to edit its pixels.");
  const img=new Image();
  img.src=src;
  await img.decode();
  const w=img.naturalWidth,h=img.naturalHeight;
  if(!w||!h||w*h>12000000||Math.max(w,h)>8192)
    throw Error("Use an image up to 12 megapixels and 8192 pixels per side.");
  const el=canvas(w,h);
  el.getContext("2d")!.drawImage(img,0,0);
  return el;
}
export function renderPicture(source:HTMLCanvasElement,crop?:Crop|null,view?:Projection|null,key?:string|null,sideCrop?:string|null) {
  source=cropSides(source,sideCrop);
  const {width:w,height:h}=source;
  const base=canvas(w,h),ctx=base.getContext("2d")!;
  if(crop && Object.hasOwn(crops,crop)) {
    ctx.beginPath();
    if(crop==="Oval")ctx.ellipse(w/2,h/2,w/2,h/2,0,0,2*Math.PI);
    else if(crop==="Rounded")ctx.roundRect(0,0,w,h,{x:w*.15,y:h*.15});
    else {
      const points=crops[crop].match(/\d+/g)!.map(Number);
      for(let i=0;i<points.length;i+=2)ctx.lineTo(w*points[i]/100,h*points[i+1]/100);
    }
    ctx.closePath();ctx.clip();
  }
  ctx.drawImage(source,0,0);
  if(validKey(key))keyColor(base,key);
  const settings=camera(view);
  if(!settings)return base;
  const [yaw,pitch]=[settings.y,settings.x].map(d=>d*Math.PI/180);
  const out=canvas(w,h),face=canvas(w,h),f=face.getContext("2d")!;
  // Parallel views use an affine projection. Perspective views project
  // a plane in camera space, sampling one output scanline at a time.
  if(view?.startsWith("custom:")){
    const a=Math.cos(yaw),b=Math.sin(yaw)*Math.sin(pitch),d=Math.cos(pitch);
    const side=Math.min(h*.3,settings.depth*4/3);
    const k=Math.min(1,(h-side)/(Math.abs(b)*w+d*h));
    f.translate(w/2,(h-side)/2);
    f.transform(a*k,b*k,0,d*k,0,0);
    f.drawImage(base,-w/2,-h/2);
  }else if(yaw&&pitch){
    const a=Math.cos(yaw),b=Math.sin(yaw)*Math.sin(pitch)*h/w,d=Math.cos(pitch);
    const k=.93/Math.max(a,d+Math.abs(b)*w/h);
    f.translate(w/2,h*.47);f.transform(a*k,b*k,0,d*k,0,0);
    f.drawImage(base,-w/2,-h/2);
  }else{
    const vertical=!!pitch,n=vertical?h:w,m=vertical?w:h;
    const skew=Math.sin(yaw||pitch)*.55,scale=.93*(1-Math.abs(skew)/2);
    const cos=Math.cos(yaw||pitch);
    for(let i=0;i<n;i++){
      const x=(i+.5)/n-.5,u=x/(scale*cos-skew*x);
      if(Math.abs(u)>.5) continue;
      const factor=scale/(1+u*skew),a=(u+.5)*n-.5;
      const start=(1-factor)*m/2;
      if(vertical)f.drawImage(base,0,a,w,1,start,i,w*factor,1);
      else f.drawImage(base,a,0,1,h,i,start,1,h*factor);
    }
  }
  const result=out.getContext("2d")!;
  const depth=view?.startsWith("custom:")?Math.round(Math.min(h*.3,settings.depth*4/3)):Math.max(1,Math.round(Math.min(w,h)*.028));
  for(let i=1;i<=Math.min(depth,12);i++)result.drawImage(face,0,Math.round(i*depth/Math.min(depth,12)));
  result.globalCompositeOperation="source-in";
  result.fillStyle="#38475a";result.fillRect(0,0,w,h);
  result.globalCompositeOperation="source-over";
  result.drawImage(face,0,0);
  return out;
}

// Only remove pixels connected to a matching edge or to the sampled point.
// Enclosed foreground details of the same color remain opaque.
export function removeColor(pixels:Uint8ClampedArray,width:number,seed:number,tolerance:number,all:boolean,softness=0,auto=false) {
  const count=pixels.length/4,queue=new Uint32Array(count),seen=new Uint8Array(count);
  // Estimate dominant background colors from a bounded sample of the perimeter.
  const palette:number[][]=[];
  if(auto){
    const bins=new Map<number,number[]>(),h=count/width;
    for(let t=0;t<128;t++){
      const x=Math.floor(width*t/128),y=Math.floor(h*t/128);
      for(const i of [x,count-width+x,y*width,y*width+width-1]){
        const j=i*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2];
        if(!pixels[j+3])continue;
        const k=(r>>5)*64+(g>>5)*8+(b>>5);
        const bin=bins.get(k)??[0,0,0,0];
        bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;bins.set(k,bin);
      }
    }
    for(const bin of [...bins.values()].sort((a,b)=>b[3]-a[3]).slice(0,8)){
      if(bin[3]>=16)palette.push(bin.slice(0,3).map(v=>Math.round(v/bin[3])));
    }
  }
  if(!palette.length)palette.push(Array.from(pixels.subarray(4*seed,4*seed+3)));
  let head=0,tail=0;
  function visit(i:number) {
    if(seen[i])return;
    seen[i]=1;
    const j=i*4;
    let diff=256;
    for(const color of palette){
      diff=Math.min(diff,Math.max(Math.abs(pixels[j]-color[0]),Math.abs(pixels[j+1]-color[1]),Math.abs(pixels[j+2]-color[2])));
      if(diff<=tolerance)break;
    }
    if(diff>tolerance){
      if(diff<tolerance+softness)pixels[j+3]*=(diff-tolerance)/softness;
      return;
    }
    pixels[j+3]=0;
    queue[tail++]=i;
  }
  if(all){for(let i=0;i<count;i++)visit(i);return;}
  if(!auto)visit(seed);
  for(let i=0;i<width;i++){visit(i);visit(count-width+i);}
  for(let i=0;i<count;i+=width){visit(i);visit(i+width-1);}
  while(head<tail){
    const i=queue[head++];
    if(i>=width)visit(i-width);
    if(i+width<count)visit(i+width);
    if(i%width)visit(i-1);
    if((i+1)%width)visit(i+1);
  }
}
