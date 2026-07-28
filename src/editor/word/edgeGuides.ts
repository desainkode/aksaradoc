import type {Segment} from "../pictureEditsData";
import {maxGuides} from "../pictureEditsData";

// Word segments the native layer at its own pixel resolution. Limit the
// working copy to small images and never upscale an already enlarged layer.
export function wordLayerScale(w:number,h:number){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<3||h<3)return 1;
  return Math.max(1,Math.min(3,Math.floor(1800/Math.max(w,h)),Math.floor(Math.sqrt(2400000/(w*h)))));
}

export async function wordLayerSource(original:string,w:number,h:number){
  const scale=wordLayerScale(w,h);
  if(scale===1||typeof Image==="undefined")return original;
  const img=new Image();
  img.src=original;
  await img.decode();
  if(img.naturalWidth!==w||img.naturalHeight!==h)return original;
  const canvas=document.createElement("canvas");
  canvas.width=w*scale;
  canvas.height=h*scale;
  const ctx=canvas.getContext("2d");
  if(!ctx)return original;
  ctx.imageSmoothingEnabled=true;
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const png=canvas.toDataURL("image/png");
  return png.startsWith("data:image/png;base64,")?png:original;
}

// Word recomputes its own mask. Sample both sides of the visible boundary,
// including holes and disconnected regions a single brush centerline misses.
export function edgeGuides(rgba:Uint8ClampedArray,w:number,h:number):Segment[]{
  if(w<3||h<3||rgba.length!==4*w*h)return [];
  const vertical=h>w;
  const across=vertical?h:w,down=vertical?w:h;
  const alpha=(x:number,y:number)=>rgba[4*(vertical?x*w+y:y*w+x)+3];
  const pct=(v:number,n:number)=>Math.round(100000*v/n);
  const minimum=Math.max(4,Math.round(across/100));
  // Increase the spacing instead of truncating the bottom of a detailed mask.
  for(let gap=minimum;gap<=Math.max(minimum,down);gap=Math.ceil(gap*1.35)){
    const result:Segment[]=[];
    const inset=Math.max(1,Math.floor(across/480));
    for(let y=Math.min(Math.floor(gap/2),Math.floor(down/2));y<down&&result.length<=maxGuides;y+=gap){
      let start=0;
      while(start<across&&result.length<=maxGuides){
        const keep=alpha(start,y)>=128;
        let end=start+1;
        while(end<across&&(alpha(end,y)>=128)===keep)end++;
        if(end-start===across)break;
        // Stay off antialiased edges. Don't draw through empty outer margins.
        let left=start+inset,right=end-1-inset;
        if(start===0)left=Math.max(left,end-7*inset);
        if(end===across)right=Math.min(right,start+7*inset-1);
        if(left<=right){
          const fixed=pct(y,down),a=pct(left,across),b=pct(right,across);
          result.push(vertical?{keep,x1:fixed,y1:a,x2:fixed,y2:b}:{keep,x1:a,y1:fixed,x2:b,y2:fixed});
        }
        start=end;
      }
    }
    if(result.length<=maxGuides&&result.some(m=>m.keep)&&result.some(m=>!m.keep))return result;
  }
  return [];
}
