// Run after npm run build with Playwright and Chrome installed.
const { chromium } = require("playwright");
const assert=require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve("releases/browser-check");
fs.mkdirSync(dir,{recursive:true});
const target = name => path.join(dir,name);
async function check(browser){
  const page = await browser.newPage({viewport:{width:1366,height:900},locale:"id-ID"});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on("pageerror",err=>{errors.push(err.message);console.log("ERROR",err.message.slice(0,200));});
  page.on("console",msg=>{if(msg.type()==="error") console.log(msg.text().slice(0,130));});
  await page.setContent('<!doctype html><html style="height:100%"><body style="margin:0;height:100%"><div id="editor" style="height:100%"></div></body></html>');
  await page.addStyleTag({path:"dist/browser/aksaradoc.css"});
  await page.addScriptTag({path:"dist/browser/aksaradoc.global.js"});
  const heading="<h1>Laporan kegiatan</h1><p>Rapat koordinasi tim, 15 Juni 2026</p><h2>Ringkasan</h2><p>Tim menyelesaikan tiga tahap persiapan. Tabel berikut merangkum penanggung jawab dan status setiap kegiatan.</p>";
  const table="<table><tbody>"+[["Kegiatan","Penanggung jawab","Status"],["Penyusunan materi","Nadia","Selesai"],["Uji coba","Dimas","Selesai"],["Evaluasi","Sari","Dijadwalkan"]].map((r,i)=>"<tr>"+r.map(t=>i?"<td><p>"+t+"</p></td>":"<th><p>"+t+"</p></th>").join("")+"</tr>").join("")+"</tbody></table>";
  const shape='<figure data-ad-shape=\'{"kind":"Rounded Rectangle","text":"Tahap berikutnya","w":5,"h":1.4,"angle":0}\'></figure>';
  const content=heading+table+"<p></p>"+shape+"<p>Evaluasi akan dilakukan setelah seluruh peserta mengirim masukan.</p>"+'<div data-break="Page" kind="Page"></div><h1>Rencana tindak lanjut</h1><p>Tim bertemu kembali pada Senin untuk meninjau hasil evaluasi.</p>';
  await page.evaluate(defaultContent=>window.app=AksaraDoc.mount(document.querySelector("#editor"),{documentTitle:"Laporan kegiatan",defaultContent}),content);
  const loc=s=>page.locator(s).first();
  const button=name=>page.getByRole("button",{name,exact:true}).first();
  const tab=name=>page.getByRole("tab",{name,exact:true}).click();
  const settle=()=>page.waitForTimeout(350);
  async function shot(name,bar=false){
    await settle();
    await page.screenshot({path:target(name+".png"),...(bar?{clip:{x:0,y:0,width:page.viewportSize().width,height:220}}:{})});
    console.log(name,await page.evaluate(()=>[...document.querySelectorAll(".aksara-tabs,.aksara-ribbon,.aksara-workspace,.aksara-paper,.aksara-status")].map(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight].join("/")).join(" ")));
  }
  await loc(".aksara-body").waitFor();
  await shot("editor");
  for (const [sel,height] of Object.entries({".aksara-title":36,".aksara-tabs":28,".aksara-ribbon":96,".aksara-status":24,".aksara-ruler.horizontal":20})){
    assert.equal((await loc(sel).boundingBox()).height,height,sel);
  }
  assert.equal((await loc(".aksara-ruler.vertical").boundingBox()).width,20);
  const paper=await loc(".aksara-paper").boundingBox();
  assert.ok(Math.abs(paper.width-21*96/2.54)<1);
  assert.ok(Math.abs((await loc(".aksara-body h1").boundingBox()).x-paper.x-96)<1);
  await page.keyboard.press("Control+F1");await tab("Insert");
  assert.equal((await loc(".aksara-ribbon").boundingBox()).y,64);
  await button("Shapes").click();
  await shot("gallery");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+F1");
  await tab("Home");
  await page.keyboard.press("Control+p");
  await loc(".print-controls button:last-child:enabled").waitFor();
  await shot("preview");
  await page.pdf({path:target("print.pdf"),printBackground:true,preferCSSPageSize:true});
  await button("Close preview").click();
  await loc(".aksara-body td").click();
  await tab("Table Layout");await shot("table");
  await page.pdf({path:target("direct.pdf"),printBackground:true,preferCSSPageSize:true});
  await tab("Table Design");await shot("design",true);
  await loc(".ad-shape-face").click();await shot("shape");
  await tab("Insert");await shot("insert",true);
  await tab("Layout");await button("Page Setup").click();await shot("setup");
  await button("Cancel").click();
  await tab("Home");
  await loc(".page-band[data-part=header]").dblclick();
  await shot("header");
  await button("Close Header and Footer").click();
  await page.setViewportSize({width:900,height:720});await shot("narrow");
  await page.setViewportSize({width:390,height:760});
  await shot("mobile");
  const tabBox=await page.getByRole("tab",{name:"Shape Format"}).boundingBox();
  assert.ok((await page.getByRole("tab",{name:"File"}).boundingBox()).x>=0);
  assert.ok(tabBox.x>0 && tabBox.x+tabBox.width<391);
  for(let i=0;i<5 && await button("Scroll ribbon right").isEnabled();i++){
    await button("Scroll ribbon right").click();await settle();
  }
  await shot("mobile-end");
  assert.ok((await loc(".shape-tools input[aria-label='Width (cm)']").boundingBox()).x<360);
  await page.setViewportSize({width:1280,height:840});
  await page.evaluate(defaultContent=>{
    window.app.unmount();
    window.app=AksaraDoc.mount(document.querySelector("#editor"),{documentTitle:"Rekap kegiatan",defaultContent});
  },"<h1>Rekap kegiatan</h1>"+table.replace("<table>",'<table data-theme="#185abd" data-options="grid header rows">').replace("</tbody>",Array.from({length:53},(_,i)=>"<tr><td>Agenda "+(i+1)+"</td><td>Tim "+(1+i%4)+"</td><td>Terjadwal</td></tr>").join("")+"</tbody>")+"<p>Akhir laporan.</p>");
  await loc(".aksara-body td").waitFor();await settle();
  await loc(".page-band[data-part=header]").dblclick();
  await page.locator('.running-text[contenteditable=true]').first().waitFor();
  await page.keyboard.insertText("Sekretariat  |  Juni 2026");
  await button("Page Number").click();
  await button("Bottom").click();
  await button("Close Header and Footer").click();
  await settle();
  await page.locator(".aksara-workspace").evaluate(el=>el.scrollTop=1000);
  await shot("continued");
  const bg=el=>getComputedStyle(el).backgroundColor;
  const color=await loc(".flow-copy th").evaluate(bg);
  console.log("Repeated heading",color);
  assert.equal(color,await loc(".flow-split th").evaluate(bg));
  await page.keyboard.press("Control+p");
  await loc(".print-controls button:last-child:enabled").waitFor();
  await settle();
  const pages=page.locator(".print-page");
  assert.equal(await pages.count(),3);
  const rows=await pages.locator("td:first-child").allTextContents();
  assert.deepEqual(rows.slice(3),Array.from({length:53},(_,i)=>"Agenda "+(i+1)));
  assert.deepEqual(await pages.locator(".print-number").allTextContents(),["1","2","3"]);
  assert.equal(await pages.getByText("Sekretariat  |  Juni 2026",{exact:true}).count(),3);
  assert.equal(await pages.locator("th:first-child").count(),3);
  for(const n of [23,24,49]){
    const text="Agenda "+n;
    assert.equal(await pages.getByText(text,{exact:true}).locator("..").evaluate(bg),
      await page.locator(".aksara-body .flow-split").getByText(text,{exact:true}).locator("..").evaluate(bg));
  }
  await page.pdf({path:target("long.pdf"),printBackground:true,preferCSSPageSize:true});
  await button("Close preview").click();
  if(errors.length) throw new Error(errors.join("\n"));
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"chrome",headless:true});
  try{await check(browser);}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
