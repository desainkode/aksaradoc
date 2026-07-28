// Coordinates use DrawingML's thousandths of a percent, including negative
// insets for transparent padding. Scale and origin are preview-only.
export type Bounds={l:number;t:number;r:number;b:number};
export type CropAction="Fit"|"Fill"|number;
export const full={l:0,t:0,r:0,b:0};
export const initialCrop=(box:Bounds)=>({box,scale:1,x:0,y:0,ratio:0});
type State=ReturnType<typeof initialCrop>;
const unit=100000;
// DrawingML integer percentage offsets are signed 32-bit values.
export const minInset=-2147483648;
export const maxInset=2147483647;
export const spanX=(box:Bounds)=>unit-box.l-box.r;
export const spanY=(box:Bounds)=>unit-box.t-box.b;

function bounds(x:number,y:number,w:number,h:number){
  const l=Math.round(x),t=Math.round(y);
  return {l,t,r:unit-l-Math.max(1,Math.round(w)),b:unit-t-Math.max(1,Math.round(h))};
}

export function layoutCrop(state:State,aspect:number,action:CropAction):State{
  const {box,scale}=state,w=spanX(box),h=spanY(box);
  if(typeof action==="number"){
    if(!action)return {...state,ratio:0};
    const width=Math.min(w,h*action/aspect),height=width*aspect/action;
    // Clamp preset placement when the previous Fit view contained padding.
    const center=(from:number,size:number,length:number)=>Math.max(Math.min(0,unit-length),
      Math.min(Math.max(0,unit-length),from+(size-length)/2));
    return {...state,ratio:action,box:bounds(center(box.l,w,width),center(box.t,h,height),width,height)};
  }
  // Preserve the current frame in page coordinates while scaling the source.
  const factor=(action==="Fit"?Math.min:Math.max)(w,h)/unit;
  let width=w/factor,height=h/factor;
  // A one-unit rounding error on a very thin preset can become hundreds of
  // pixels after Fit. Use the chosen ratio while the handles are locked.
  if(action==="Fit"&&state.ratio){
    width=unit*Math.max(1,state.ratio/aspect);
    height=unit*Math.max(1,aspect/state.ratio);
  }
  const next=bounds((unit-width)/2,(unit-height)/2,width,height);
  return {...state,box:next,scale:scale*factor,
    x:state.x+scale*(box.l-next.l*factor),y:state.y+scale*(box.t-next.t*factor)};
}

export function moveCrop(box:Bounds,x:number,y:number){
  // With padding, pan within the spare space instead of clipping the image.
  function delta(n:number,a:number,b:number){
    const low=Math.max(minInset-a,b-maxInset,Math.min(-a,b));
    const high=Math.min(maxInset-a,b-minInset,Math.max(-a,b));
    return Math.max(low,Math.min(high,Math.round(n)));
  }
  const dx=delta(x,box.l,box.r),dy=delta(y,box.t,box.b);
  return {l:box.l+dx,r:box.r-dx,t:box.t+dy,b:box.b-dy};
}

export function resizeLocked(box:Bounds,handle:string,x:number,y:number){
  const w=spanX(box),h=spanY(box);
  const left=handle.includes("l"),right=handle.includes("r"),top=handle.includes("t"),bottom=handle.includes("b");
  const dw=(left?-x:right?x:0)/w,dh=(top?-y:bottom?y:0)/h;
  const change=Math.abs(dw)>Math.abs(dh)?dw:dh;
  const spaceX=left?box.l:right?box.r:Math.min(box.l,box.r)*2;
  const spaceY=top?box.t:bottom?box.b:Math.min(box.t,box.b)*2;
  const factor=Math.max(Math.min(1,1000/Math.min(w,h)),1+Math.min(change,Math.max(0,spaceX/w),Math.max(0,spaceY/h)));
  return bounds(box.l+w*(1-factor)*(left?1:right?0:.5),box.t+h*(1-factor)*(top?1:bottom?0:.5),w*factor,h*factor);
}
