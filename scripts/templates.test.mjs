import test,{after} from "node:test";
import assert from "node:assert/strict";
import { readFileSync,writeFileSync } from "node:fs";
import { createServer } from "vite";
import { JSDOM } from "jsdom";
import { unzipSync,strFromU8,zipSync,strToU8 } from "fflate";
import { templates,buildTemplate } from "../src/editor/templates.ts";

const {window}=new JSDOM("<!doctype html><body><div id='app'></div></body>");
const {document}=window;
Object.assign(globalThis,{window,document,HTMLElement:window.HTMLElement,DOMParser:window.DOMParser,FormData:window.FormData,
  ResizeObserver:class {observe(){} disconnect(){}},IS_REACT_ACT_ENVIRONMENT:true});
Object.defineProperty(document,"fonts",{value:{ready:Promise.resolve()}});
window.HTMLDialogElement.prototype.showModal=function(){this.open=true};
window.HTMLDialogElement.prototype.close=function(){this.open=false};
const {default:React,act}=await import("react");
globalThis.React=React;
const {createRoot}=await import("react-dom/client");
const {getSchema}=await import("@tiptap/react");
const {default:StarterKit}=await import("@tiptap/starter-kit");
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
after(async()=>{await vite.close();window.close()});
const load=file=>vite.ssrLoadModule("/src/editor/"+file);
const {readDocument}=await load("documentFile.ts");
const {documentNodes}=await load("documentNodes.ts");
const {FontStyle,ParagraphFormat,Scripts}=await load("formatting.ts");
const {exportDocx}=await load("word/exportDocx.ts");
const {mergeLetter}=await load("merge/letters.ts");
const {Workspace,defaults}=await load("workspace.ts");
const {RunningParts}=await load("runningParts.ts");
const schema=getSchema([StarterKit,...documentNodes,FontStyle,ParagraphFormat,...Scripts]);
const bandSchema=getSchema([StarterKit,FontStyle,ParagraphFormat]);
const open=file=>readDocument("template.json",JSON.stringify(file),schema,bandSchema);
const blank={independent:[],documents:{}};

test("every built-in template validates and exports as editable Word",async()=>{
  assert.equal(new Set(templates.map(t=>t.id)).size,9);
  const files={};
  for(const item of templates) {
    const {file,fields}=buildTemplate(item);
    assert.ok(fields.length);
    const doc=open(file);
    assert.equal(doc.title,item.title);
    const {data,warnings}=await exportDocx(doc.body,{...defaults,...doc.settings,title:doc.title},doc.header??blank,doc.footer??blank);
    assert.deepEqual(warnings,[]);
    const xml=strFromU8(unzipSync(new Uint8Array(data))["word/document.xml"]);
    assert.ok(xml.includes("<w:t"));
    if(item.id==="laporan") assert.match(xml,/TOC /);
    if(item.id==="sertifikat") assert.match(xml,/w:orient="landscape"/);
    if(item.id==="invoice") assert.match(xml,/w:tbl>/);
    files[item.id+".json"]=strToU8(JSON.stringify(file,null,2));
    files[item.id+".docx"]=new Uint8Array(data);
  }
  if(process.env.AKSARADOC_TEMPLATE_PACK) writeFileSync(process.env.AKSARADOC_TEMPLATE_PACK,zipSync(files));
});
test("repeated placeholders and footer change together without leaking into a fresh template",()=>{
  const item=templates.find(t=>t.id==="laporan");
  const filled=open(buildTemplate(item,{"Nama organisasi":"Ruang & Aksi","Penyusun":" "}).file);
  assert.match(JSON.stringify(filled.body),/Ruang & Aksi/);
  assert.match(JSON.stringify(filled.footer),/Ruang & Aksi/);
  assert.match(JSON.stringify(filled.body),/\[Penyusun\]/);
  assert.doesNotMatch(JSON.stringify(buildTemplate(item)),/Ruang & Aksi/);
});
test("invitation retains merge fields and accepts the existing recipient file",async()=>{
  const {readSource}=await load("merge/source.ts");
  const data=readSource("sample.xlsx",readFileSync("scripts/fixtures/recipients.xlsx")).read(0);
  const invitation=buildTemplate(templates.find(t=>t.id==="undangan"),{"Nama acara":"Festival Buku"}).file;
  const result=mergeLetter({body:open(invitation).body,header:blank,footer:blank},data,0);
  const text=schema.nodeFromJSON(result.body).textContent;
  assert.ok(data.rows[0].every(value=>text.includes(value)));
  assert.equal(text.match(/Festival Buku/g).length,2);
});
test("File gallery filters, previews edits, cancels safely and confirms a fresh document",async t=>{
  const {DocumentActions}=await load("components/DocumentActions.tsx");
  const {FileMenu}=await load("components/tabs/FileMenu.tsx");
  await load("components/TemplateGallery.tsx");
  const root=createRoot(document.getElementById("app"));
  t.after(async()=>{await act(()=>root.unmount())});
  const h=React.createElement;
  const band={editor:{schema:bandSchema},independent:[]};
  const parts={body:{schema},header:band,footer:band};
  let result;
  await act(async()=>root.render(h(Workspace.Provider,{value:{settings:{...defaults,title:"Dokumen lama"}}},
    h(RunningParts.Provider,{value:parts},h(DocumentActions,{replace:doc=>result=doc,id:"test"},h(FileMenu))))));
  const click=async text=>act(async()=>{
    const button=Array.from(document.querySelectorAll("button")).find(el=>el.textContent===text);
    assert.ok(button,text);button.click();
  });
  const type=async (input,value)=>act(async()=>{
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set.call(input,value);
    input.dispatchEvent(new window.Event("input",{bubbles:true}));
  });
  await click("Templates");
  await type(document.querySelector("[aria-label='Cari templat']"),"sertifikat");
  assert.equal(document.querySelectorAll(".template-grid nav button").length,1);
  const name=Array.from(document.querySelectorAll(".template-grid label")).find(l=>l.textContent==="Nama penerima");
  await type(name.querySelector("input"),"Dian <A>");
  assert.ok(document.querySelector(".template-preview").textContent.includes("Dian <A>"));
  await click("Gunakan templat");
  assert.match(document.querySelector("dialog").textContent,/Dokumen lama/);
  await click("Cancel");
  assert.equal(result,undefined);
  await click("Templates");
  await click("Notulen rapat");
  await click("Gunakan templat");
  await click("Create");
  assert.equal(result.title,"Notulen rapat");
  assert.ok(result.body.content.some(n=>n.type==="table"));
});
