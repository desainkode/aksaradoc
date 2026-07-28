import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const {chromium,firefox,webkit}=createRequire(import.meta.url)("playwright");
const channel=process.env.BROWSER_CHANNEL||"chrome";
const browser=await (channel==="firefox"?firefox.launch():channel==="webkit"?webkit.launch():chromium.launch({channel}));
const dir="releases/fidelity/"+channel;
mkdirSync(dir,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const mode=process.env.QUIRKS?"quirks":"standard";
  await page.setContent((mode==="standard"?"<!doctype html>":"")+'<div id="host" style="height:850px"></div>');
  await page.addStyleTag({path:"dist/browser/aksaradoc.css"});
  await page.addScriptTag({path:"dist/browser/aksaradoc.global.js"});
  const words=Array.from({length:900},(_,i)=>"w"+String(i).padStart(4,"0"));
  const html='<table style="table-layout:fixed;width:100%"><thead><tr><th>Heading</th><th>Other</th></tr></thead><tbody><tr><td><p><strong>'+words.join(" ")+'</strong></p><p>{{name}}</p></td><td>Short</td></tr><tr><td>Tail</td><td>Done</td></tr></tbody></table>';
  await page.evaluate(initialContent=>{
    window.api=AksaraDoc.mount(document.getElementById("host"),{initialContent,template:{enabled:true}});
  },html);
  await page.waitForFunction(()=>api.isReady());
  const original=await page.evaluate(()=>api.getHTML());
  const result=await page.evaluate(()=>api.getPrintHTML());
  const print=await browser.newPage();
  await print.setContent(result);
  await print.emulateMedia({media:"print"});
  const overflow=await print.locator(".print-column").evaluateAll(cols=>cols.map(c=>c.scrollHeight-c.clientHeight));
  console.log("Overflow",overflow);
  if(overflow.some(x=>x>1)) {
    const metrics=()=>[".print-column","table","td","p","strong"].map(s=>{
      const el=document.querySelector(".aksara-print-root "+s),cs=getComputedStyle(el);
      return [s,el.offsetWidth,el.offsetHeight,cs.font,cs.lineHeight,cs.whiteSpace,cs.boxSizing,cs.padding];
    });
    await page.evaluate(result=>{const doc=new DOMParser().parseFromString(result,"text/html");document.body.append(doc.body.firstElementChild)},result);
    console.log(await page.evaluate(metrics),await print.evaluate(metrics));
  }
  assert.ok(overflow.every(x=>x<=1));
  const pages=await print.locator(".print-page").allTextContents();
  assert.ok(pages.length>1&&pages.length<20);
  assert.ok(pages.every(t=>t.includes("Heading")));
  console.log("Words per page",pages.map(t=>t.match(/w\d{4}/g)?.length||0));
  const text=pages.join("");
  assert.deepEqual(text.match(/w\d{4}/g),words);
  for(const key of ["Short","{{name}}","Tail","Done"]) assert.equal(text.split(key).length,2,key);
  assert.equal(await page.evaluate(()=>api.getHTML()),original);
  await page.waitForFunction(count=>api.getPageCount()===count,pages.length,{timeout:10000});
  const lines=await page.evaluate(()=>{
    const sheets=[...document.querySelectorAll(".sheet-decoration")].map(s=>s.getBoundingClientRect());
    const locations=new Set();
    for(const strong of document.querySelectorAll(".sheet-surface .ProseMirror td strong")) {
      for(const rect of strong.getClientRects()) {
        if(rect.width>0) locations.add(sheets.findIndex(s=>rect.top>=s.top-1 && rect.bottom<=s.bottom+1));
      }
    }
    return [...locations];
  });
  console.log("Editable text on pages",lines);
  assert.ok(!lines.includes(-1) && lines.length>1);
  if(browser.browserType()===chromium) await print.pdf({path:dir+"/tall-"+mode+".pdf",preferCSSPageSize:true,printBackground:true});
  assert.deepEqual(errors,[]);
  console.log(channel,pages.length,"pages",words.length,"tokens, one short cell and final row");
  await page.evaluate(()=>api.unmount());
} finally {await browser.close()}
