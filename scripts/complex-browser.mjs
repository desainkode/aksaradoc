import { createRequire } from "node:module";
import assert from "node:assert/strict";
import {mkdirSync,writeFileSync} from "node:fs";
import {unzipSync,strFromU8} from "fflate";
import {cases,markers,words} from "./fixtures/complex.mjs";

const {chromium,firefox,webkit}=createRequire(import.meta.url)("playwright");
const engine=process.env.BROWSER_CHANNEL||"chrome";
const browser=await (engine==="firefox"?firefox.launch():engine==="webkit"?webkit.launch():chromium.launch({channel:engine}));
const folder="releases/fidelity/"+engine;
mkdirSync(folder,{recursive:true});
try {
  console.log(engine,browser.version());
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,360))});
  page.on("console",m=>{if(m.type()==="error")console.error(m.text().slice(0,210))});
  await page.setContent('<!doctype html><div id="host" style="height:850px"></div>');
  await page.addStyleTag({path:"dist/browser/aksaradoc.css"});
  await page.addScriptTag({path:"dist/browser/aksaradoc.global.js"});
  for(const [name,html] of Object.entries(cases)){
    await page.evaluate(initialContent=>{
      window.api=AksaraDoc.mount(document.getElementById("host"),{initialContent});
    },html);
    await page.waitForFunction(()=>api.isReady());
    const original=await page.evaluate(()=>api.getHTML());
    const print=await browser.newPage({viewport:{width:1280,height:1200}});
    await print.emulateMedia({media:"print"});
    await print.setContent(await page.evaluate(()=>api.getPrintHTML()));
    await print.evaluate(()=>document.fonts.ready);
    const pages=await print.locator(".print-page").allTextContents();
    console.log(name,pages.length,"pages");
    assert.ok(pages.length>1 && pages.length<20);
    assert.ok(pages.every(t=>t.includes("Heading")));
    const text=pages.join("");
    assert.equal(text.split("Region").length,2);
    if(name==="spans"){
      assert.deepEqual(text.match(/row\d{3}/g),markers);
      assert.equal(text.split("Totals").length,2);
      assert.match(original,/rowspan="84"/);
      const rows=await print.locator(".print-column > table").evaluateAll(tables=>tables.map(t=>{
        const first=t.rows[1].cells[0];
        return [first.rowSpan,t.rows.length-1,first.colSpan];
      }));
      for(const [actual,expected,cols] of rows)assert.deepEqual([actual,cols],[expected,2]);
      const bytes=await page.evaluate(async()=>Array.from(new Uint8Array((await api.exportDOCX()).data)));
      const xml=strFromU8(unzipSync(Uint8Array.from(bytes))["word/document.xml"]);
      assert.match(xml,/Totals/);
      assert.deepEqual(xml.match(/row\d{3}/g),markers);
      assert.equal(xml.match(/<w:vMerge\b/g)?.length,84);
      writeFileSync(folder+"/spans.docx",Uint8Array.from(bytes));
    }else{
      assert.deepEqual(text.match(/word\d{3}/g),words);
      for(const key of ["ListItem","NestedValue"])assert.equal(text.split(key).length,2);
      assert.equal(await print.locator(".print-column img").count(),1);
    }
    const overflow=await print.locator(".print-column").evaluateAll(cols=>cols.map(c=>Math.max(c.scrollHeight-c.clientHeight,c.scrollWidth-c.clientWidth)));
    assert.ok(overflow.every(x=>x<=1),JSON.stringify(overflow));
    assert.deepEqual(errors,[]);
    await page.waitForFunction(count=>api.getPageCount()===count,pages.length,{timeout:10000});
    assert.equal(await page.evaluate(()=>api.getHTML()),original);
    await print.locator(".print-page").first().screenshot({path:folder+"/"+name+".png"});
    if(browser.browserType()===chromium) await print.pdf({path:folder+"/"+name+".pdf",preferCSSPageSize:true,printBackground:true});
    await print.close();
    await page.evaluate(()=>api.unmount());
  }
  assert.deepEqual(errors,[]);
  console.log("PASS");
}finally{await browser.close()}
