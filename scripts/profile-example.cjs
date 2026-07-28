const {chromium}=require("playwright");
(async()=>{
const server=await (await import("vite")).createServer({plugins:[{name:"profile-example",enforce:"pre",transform(code,id){
  if(!id.endsWith("/examples/integration/main.tsx")) return;
  return 'import {Profiler} from "react";\n'+code.replace("<Example />",'<Profiler id="editor" onRender={(_,phase,ms)=>window.samples.push({phase,ms})}><Example /></Profiler>');
}}],server:{host:"127.0.0.1",port:0,open:false}});
let browser;
try{
await server.listen();browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage();page.setDefaultTimeout(15000);
const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",m=>{if(["error","warning"].includes(m.type())) errors.push(m.text().slice(0,260))});
await page.addInitScript(()=>window.samples=[]);
await page.goto(server.resolvedUrls.local[0]+"examples/integration/");
await page.locator(".aksara-body h1").first().click();
await page.keyboard.press("End");
await page.evaluate(()=>window.samples.length=0);
await page.keyboard.type("abcde",{delay:80});
await page.waitForTimeout(350);
const commits=await page.evaluate(()=>window.samples);
if(!commits.length||commits.some(c=>c.phase==="mount"))throw Error("Missing updates or unexpected remount");
console.log("Strict Mode commits, five characters",commits.length,"total render ms",commits.reduce((sum,c)=>sum+c.ms,0));
await page.getByText("Insert name",{exact:true}).first().click();
await page.locator(".aksara-body h1 .ad-token").first().waitFor();
await page.getByText("Set header",{exact:true}).click();
await page.getByText("Set footer",{exact:true}).click();
await page.getByText("Snapshot",{exact:true}).click();
await page.getByText("Restore",{exact:true}).click();
await page.locator(".aksara-body h1 .ad-token").first().waitFor();
await page.getByLabel("Read only").check();
await page.locator('.aksara-body[contenteditable="false"]').first().waitFor();
console.log("Strict Mode",errors);if(errors.length)process.exitCode=1;
}finally{await browser?.close();await server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
