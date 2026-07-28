import {after} from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
const {window}=new JSDOM('<!doctype html><body><button id="host">Host</button><div id="app"></div></body>',{pretendToBeVisual:true});
const {document}=window;
const errors=[];
window.addEventListener("error",e=>errors.push(e.error));
for(const key of ["document","Node","Element","HTMLElement","HTMLImageElement","DOMParser","MutationObserver","getComputedStyle","requestAnimationFrame","cancelAnimationFrame","NodeFilter","FormData"])
  globalThis[key]=window[key];
Object.assign(globalThis,{window,IS_REACT_ACT_ENVIRONMENT:true,ResizeObserver:class {observe(){} unobserve(){} disconnect(){}}});
Object.defineProperty(document,"fonts",{value:Object.assign(new window.EventTarget(),{ready:Promise.resolve()})});
window.HTMLElement.prototype.scrollIntoView=()=>{};
window.HTMLElement.prototype.scrollBy=()=>{};
window.Range.prototype.getClientRects=()=>[];
window.Range.prototype.getBoundingClientRect=()=>new window.DOMRect();
const {createElement:h,act}=await import("react");
const {createRoot}=await import("react-dom/client");
const {AksaraDoc}=await import("../dist/lib/aksaradoc.js");
const host=document.querySelector("#app");
const root=createRoot(host);
const render=async (...props)=>act(async()=>{
  root.render(props.map((p,i)=>h(AksaraDoc,{key:i,...p})));
  await new Promise(resolve=>setTimeout(resolve,5));
});
const get=selector=>host.querySelector(selector);
const body=()=>get(".aksara-body");
const click=async el=>act(async()=>el.click());
const press=async(el,key)=>act(async()=>el.dispatchEvent(new window.KeyboardEvent("keydown",{key,ctrlKey:key==="F1",bubbles:true,cancelable:true})));
after(async()=>{await act(()=>root.unmount());window.close();assert.deepEqual(errors,[])});

export {window,document,host,act,render,get,body,click,press};
