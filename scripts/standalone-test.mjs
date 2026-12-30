import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {JSDOM,VirtualConsole} from "jsdom";

const html=readFileSync("dist/standalone.html","utf8");
const errors=[];
const consoleSink=new VirtualConsole();
consoleSink.on("jsdomError",e=>errors.push(e));
consoleSink.on("error",(...args)=>errors.push(Error(args.join(" "))));
const {window}=new JSDOM(html,{runScripts:"outside-only",pretendToBeVisual:true,virtualConsole:consoleSink,url:"https://offline.invalid/"});
const {document}=window;
Object.assign(window,{TextEncoder,TextDecoder,ResizeObserver:class {observe(){} disconnect(){}},structuredClone});
Object.defineProperty(document,"fonts",{value:Object.assign(new window.EventTarget(),{ready:Promise.resolve()})});
window.HTMLElement.prototype.scrollIntoView=()=>{};
window.HTMLElement.prototype.scrollBy=()=>{};
window.Range.prototype.getClientRects=()=>[];
window.Range.prototype.getBoundingClientRect=()=>new window.DOMRect();
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
const wait=async selector=>{
  for(let i=0;i<100;i++){
    if(errors.length) throw errors[0];
    const el=document.querySelector(selector);
    if(el) return el;
    await new Promise(resolve=>setTimeout(resolve,15));
  }
  throw Error("Missing "+selector);
};
try {
  assert.equal(document.querySelector("link").getAttribute("href"),"./browser/aksaradoc.css");
  assert.equal(document.scripts[0].getAttribute("src"),"./browser/aksaradoc.global.js");
  window.eval(readFileSync("dist/browser/aksaradoc.global.js","utf8")+"\nwindow.AksaraDoc=AksaraDoc;");
  const mount=window.AksaraDoc.mount;
  let instance;
  window.AksaraDoc.mount=(...args)=>(instance=mount(...args));
  window.eval(document.scripts[1].textContent);
  const body=await wait('.aksara-body[contenteditable="true"]');
  assert.match(body.textContent,/Catatan rapat/);
  (await wait('[role="tab"][aria-label="File"]')).click();
  await wait('[role="group"][aria-label="Document"]');
  Array.from(document.querySelectorAll("button")).find(b=>b.textContent==="Templates").click();
  await wait("dialog.template-gallery[open]");
  assert.equal(document.querySelectorAll(".template-grid nav button").length,9);
  (await wait('[aria-label="Tutup galeri"]')).click();
  await wait('[role="tab"][aria-label="File"]');
  instance.unmount();
  assert.equal(document.getElementById("editor").children.length,0);
  if(errors.length) throw errors[0];
  console.log("OK: built standalone script, editor mount, File tab, template gallery and unmount");
} finally {window.close();}
