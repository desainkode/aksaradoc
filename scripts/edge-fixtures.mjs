// Synthetic edge cases for desktop Word. No external images or services.
import {createRequire} from "node:module";
import {mkdirSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
const {chromium}=createRequire(import.meta.url)("playwright");
const browser=await chromium.launch({channel:"chrome"});
const dir="releases/fidelity/chrome";
mkdirSync(dir,{recursive:true});
try {
  for(const name of ["curves","fine"]){
    const page=await browser.newPage({viewport:{width:1366,height:900}});
    await page.setContent('<!doctype html><body style="margin:0"><div id="app" style="height:100vh"></div></body>');
    await page.addStyleTag({path:"dist/browser/aksaradoc.css"});
    await page.addScriptTag({path:"dist/browser/aksaradoc.global.js"});
    await page.evaluate(()=>{window.api=AksaraDoc.mount(document.querySelector("#app"),{})});
    await page.waitForFunction(()=>api.isReady());
    await page.evaluate(name=>{
      const canvas=document.createElement("canvas");
      canvas.width=360;canvas.height=300;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#f8f5ee";ctx.fillRect(0,0,360,300);
      ctx.fillStyle="#067661";ctx.strokeStyle="#067661";
      if(name==="curves"){
        ctx.beginPath();ctx.ellipse(178,144,126,89,-.43,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#f8f5ee";ctx.beginPath();ctx.arc(174,137,36,0,Math.PI*2);ctx.fill();
        ctx.fillStyle="#de741b";ctx.beginPath();ctx.arc(61,66,19,0,Math.PI*2);ctx.fill();
      }else{
        ctx.beginPath();ctx.arc(180,150,42,0,Math.PI*2);ctx.fill();
        for(let i=0;i<26;i++){
          const angle=i*2*Math.PI/26;
          ctx.lineWidth=3+i%6;ctx.lineCap="round";ctx.beginPath();
          ctx.moveTo(180,150);ctx.lineTo(180+134*Math.cos(angle),150+118*Math.sin(angle));ctx.stroke();
        }
      }
      api.setHTML('<img src="'+canvas.toDataURL()+'" alt="'+name+'"/>');
    },name);
    const img=page.locator(".aksara-body img[wrap]").first();
    await img.click();
    const dialog=page.getByRole("dialog",{name:"Remove Background"});
    for(const manual of [false,true]){
      await page.getByRole("button",{name:"Remove Background",exact:true}).click();
      await dialog.getByLabel("Remove matching colors everywhere").check();
      if(manual)await dialog.getByLabel("Add edge guides for Word").uncheck();
      await dialog.getByText("Keep Changes").click();
      assert.ok(await img.getAttribute("data-ad-brush"));
      const bytes=await page.evaluate(async()=>Array.from(new Uint8Array((await api.exportDOCX()).data)));
      writeFileSync(dir+"/"+name+(manual?"-manual":"")+".docx",Buffer.from(bytes));
    }
    await page.close();
  }
  console.log("PASS");
}finally{await browser.close()}
