import test,{after} from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DOMParser } from "@xmldom/xmldom";
import { createServer } from "vite";
import { unzipSync,strFromU8 } from "fflate";
import { readSource } from "../src/editor/merge/source.ts";

globalThis.DOMParser=DOMParser;
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
after(()=>vite.close());
const {mergeLetter,generateLetters}=await vite.ssrLoadModule("/src/editor/merge/letters.ts");
const {defaults}=await vite.ssrLoadModule("/src/editor/workspace.ts");
const excel=readSource("data.xlsx",readFileSync("scripts/fixtures/recipients.xlsx"));
const csv=text=>readSource("data.csv",new TextEncoder().encode(text)).read(0);
const text=value=>({type:"text",text:value});
const doc=(...content)=>({type:"doc",content:[{type:"paragraph",content}]});
const band=value=>({independent:[],documents:{"0/default":doc(text(value))}});
const template={body:doc(text("Yth. "),{...text("{{Na"),marks:[{type:"bold"}]},text("ma}} / {{Kode}}")),
  header:band("{{Kota}}"),footer:band("{{Tanggal}}")};

test("Excel sheet choice, inline strings, zero-padded codes and dates",()=>{
  assert.deepEqual(excel.sheets,["Peserta","Cadangan"]);
  assert.deepEqual(excel.read(0).rows[0],["Ayu Lestari","00007","Bandung","08/02/2027"]);
  assert.equal(excel.read(1).rows[0][0],"Dewi Anggraini");
});
test("CSV delimiters, BOM, quotes, blank lines, embedded line breaks and leading zeros",()=>{
  const data=csv('\uFEFFNama;Kode;Alamat\r\n"Rani, ""Ani""";0003;"Jalan A\r\nBogor"\r\n\r\n');
  assert.deepEqual(data.rows,[['Rani, "Ani"',"0003","Jalan A\r\nBogor"]]);
  assert.deepEqual(csv("Nama,Kota\nBima,Depok").rows,[["Bima","Depok"]]);
  assert.equal(csv("Nama\nAyu").rows[0][0],"Ayu");
});
test("reject invalid data and missing fields before generating documents",()=>{
  for(const bad of ["a,a\n1,2","a,,b\n1,2,3","a,b\n1,2,3","a,b\n","a,b\n1,\"2"])
    assert.throws(()=>csv(bad));
  assert.throws(()=>mergeLetter(template,csv("Nama\nAyu"),0),/Kode/);
  assert.throws(()=>readSource("bad.xlsx",new Uint8Array(3)));
});
test("split fields retain marks, blank fields are reported, data isn't interpreted again",()=>{
  const original=JSON.stringify(template);
  const data=csv('Nama,Kode,Kota,Tanggal\n{{Kota}},002,,Senin');
  const result=mergeLetter(template,data,0);
  const nodes=result.body.content[0].content;
  assert.deepEqual(nodes[1],{...text("{{Kota}}"),marks:[{type:"bold"}]});
  assert.deepEqual(result.empty,["Kota"]);
  assert.equal(result.footer.documents["0/default"].content[0].content[0].text,"Senin");
  assert.equal(JSON.stringify(template),original);
});
test("range ZIP contains only requested recipients and personalized Word headers/footers",async()=>{
  const progress=[];
  const result=await generateLetters(template,excel.read(0),defaults,1,2,n=>progress.push(n),new AbortController().signal);
  const archive=unzipSync(result.bytes);
  assert.deepEqual(Object.keys(archive),["Surat-0002.docx","Surat-0003.docx"]);
  assert.deepEqual(progress,[1,2]);
  const files=unzipSync(archive["Surat-0002.docx"]);
  const xml=Object.keys(files).filter(k=>k.endsWith(".xml")).map(k=>strFromU8(files[k])).join("");
  for(const value of ["Bima Pratama","00018","Bogor","09/02/2027"]) assert.ok(xml.includes(value));
  assert.doesNotMatch(xml,/Ayu Lestari|Citra Wijaya|\{\{/);
});
test("single document, cancellation and range validation",async()=>{
  const abort=new AbortController();
  const run=(start,end)=>generateLetters(template,excel.read(0),defaults,start,end,()=>{},abort.signal);
  assert.equal((await run(0,0)).name,"Surat-0001.docx");
  await assert.rejects(run(0,3),/rentang/);
  abort.abort();
  await assert.rejects(run(0,1),{name:"AbortError"});
});

test("Mailings UI opens a local CSV, switches recipients and keeps the template intact",async t=>{
  const {JSDOM}=await import("jsdom");
  const {window}=new JSDOM("<!doctype html><body><div id='app'></div></body>");
  const {document}=window;
  Object.assign(globalThis,{window,document,HTMLElement:window.HTMLElement,IS_REACT_ACT_ENVIRONMENT:true});
  Object.defineProperty(document,"fonts",{value:{ready:Promise.resolve()}});
  window.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  window.HTMLDialogElement.prototype.close=function(){this.open=false};
  const {default:React,act}=await import("react");
  globalThis.React=React;
  const {createRoot}=await import("react-dom/client");
  const {getSchema}=await import("@tiptap/react");
  const {default:StarterKit}=await import("@tiptap/starter-kit");
  const {Workspace}=await vite.ssrLoadModule("/src/editor/workspace.ts");
  const {RunningParts}=await vite.ssrLoadModule("/src/editor/runningParts.ts");
  const {Mailings}=await vite.ssrLoadModule("/src/editor/components/Mailings.tsx");
  const schema=getSchema([StarterKit]);
  const original=doc(text("Yth. {{Nama}}"));
  const editor={schema,getJSON:()=>original};
  const band={editor,exportPart:()=>({independent:[],documents:{}})};
  const root=createRoot(document.getElementById("app"));
  t.after(async()=>{await act(()=>root.unmount());window.close()});
  const h=React.createElement;
  await act(async()=>root.render(h(Workspace.Provider,{value:{settings:defaults}},
    h(RunningParts.Provider,{value:{body:editor,header:band,footer:band}},h(Mailings,{editor})))));
  const input=document.querySelector("input[type=file]");
  Object.defineProperty(input,"files",{value:[new File(["Nama\nLintang\nDian"],"contoh.csv")]});
  await act(async()=>{
    input.dispatchEvent(new window.Event("change",{bubbles:true}));
    await vite.ssrLoadModule("/src/editor/merge/source.ts");
    await new Promise(resolve=>setTimeout(resolve,30));
  });
  const click=async label=>act(()=>document.querySelector('[aria-label="'+label+'"]').click());
  await click("Preview Results");
  assert.equal(document.querySelector(".print-column").textContent,"Yth. Lintang");
  await click("Berikutnya");
  assert.equal(document.querySelector(".print-column").textContent,"Yth. Dian");
  await click("Tutup pratinjau");
  await click("Hapus data penerima");
  assert.equal(document.querySelector("dialog"),null);
  assert.equal(original.content[0].content[0].text,"Yth. {{Nama}}");
});
