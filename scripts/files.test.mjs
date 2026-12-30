import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
import { getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { draftStore } from "../src/editor/drafts.ts";
import { DOMParser } from "@xmldom/xmldom";
import { unzipSync,strFromU8,zipSync,strToU8 } from "fflate";
globalThis.DOMParser=DOMParser;

const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const {readDocument,snapshot,blankDocument}=await vite.ssrLoadModule("/src/editor/documentFile.ts");
const {documentNodes}=await vite.ssrLoadModule("/src/editor/documentNodes.ts");
const {FontStyle,ParagraphFormat,Scripts}=await vite.ssrLoadModule("/src/editor/formatting.ts");
const {importDocx}=await vite.ssrLoadModule("/src/editor/word/importDocx.ts");
const {exportDocx}=await vite.ssrLoadModule("/src/editor/word/exportDocx.ts");
await vite.close();
const schema=getSchema([StarterKit,...documentNodes,FontStyle,ParagraphFormat,...Scripts]);
const band=getSchema([StarterKit,...documentNodes.filter(n=>!["pageBreak","tableOfContents","noteReference"].includes(n.name)),
  (await import("@tiptap/react")).Node.create({name:"pageField",inline:true,group:"inline",atom:true,addAttributes:()=>({field:{default:"page"}})})]);
const source=readFileSync("scripts/fixtures/report.json","utf8");
const open=text=>readDocument("file.json",text,schema,band);

test("SVG shapes retain JSON attributes and export vector media plus a PNG fallback",async()=>{
  const {JSDOM}=await import("jsdom");
  const {window}=new JSDOM("");
  const oldDocument=globalThis.document,oldImage=globalThis.Image;
  try {
    globalThis.document=window.document;
    globalThis.Image=class {naturalWidth=120;naturalHeight=90;async decode(){}};
    window.HTMLCanvasElement.prototype.getContext=()=>({drawImage(){}});
    window.HTMLCanvasElement.prototype.toDataURL=()=>"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
    const json=JSON.parse(source);
    json.content=[{type:"shape",attrs:{kind:"Star",angle:30,paint:"Gradient",text:"A & B",x:2.54}}];
    const file=open(JSON.stringify(json));
    assert.equal(file.body.content[0].attrs.x,2.54);
    const {data,warnings}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
    const zip=unzipSync(new Uint8Array(data));
    const svg=Object.keys(zip).find(k=>k.endsWith(".svg"));
    assert.ok(svg,warnings.join(" "));
    assert.match(strFromU8(zip[svg]),/A &amp; B/);
    assert.ok(Object.keys(zip).some(k=>k.endsWith(".png")));
  } finally {
    globalThis.document=oldDocument;
    globalThis.Image=oldImage;
    window.close();
  }
});

test("ruler settings survive a Word round trip",async()=>{
  const json=JSON.parse(source);
  const tabs=JSON.stringify([{at:5.08,kind:"Center"},{at:7.62,kind:"Right"}]);
  json.content=[{type:"paragraph",attrs:{"text-indent":"-1.27cm","margin-left":"2.54cm",tabStops:tabs},
    content:[{type:"tabSpace"},{type:"text",text:"Total"}]},
    {type:"table",content:[{type:"tableRow",attrs:{rowHeight:48},content:[120,180].map(w=>({
      type:"tableCell",attrs:{colwidth:[w]},content:[{type:"paragraph"}]}))}]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const [p,table]=importDocx("ruler.docx",data,schema,band).file.body.content;
  assert.equal(p.attrs["text-indent"],"-36pt");
  assert.equal(p.attrs.tabStops,tabs);
  assert.equal(p.content[0].type,"tabSpace");
  assert.equal(table.content[0].attrs.rowHeight,48);
  assert.deepEqual(table.content[0].content.map(c=>c.attrs.colwidth[0]),[120,180]);
});

test("native Word footnotes and endnotes survive JSON and DOCX round trips",async()=>{
  const json=JSON.parse(source);
  const reference=(kind,text)=>({type:"noteReference",attrs:{kind,text}});
  json.content=[{type:"paragraph",content:[{type:"text",text:"Data"},
    reference("footnote","Sumber & catatan\nBaris kedua"),{type:"text",text:" lainnya"},
    reference("endnote","Lampiran A")]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const zip=unzipSync(new Uint8Array(data));
  const xml=strFromU8(zip["word/document.xml"]);
  for(const kind of ["footnote","endnote"]) {
    assert.ok(xml.includes("w:"+kind+"Reference"));
    assert.ok(zip["word/"+kind+"s.xml"]);
  }
  const reopened=importDocx("catatan.docx",data,schema,band).file;
  const attrs=doc=>doc.content[0].content.filter(n=>n.type==="noteReference").map(n=>({...n.attrs}));
  assert.deepEqual(attrs(reopened.body),attrs(json));
  json.content[0].content[1].attrs.kind="wrong";
  assert.throws(()=>open(JSON.stringify(json)));
});

test("dynamic TOC keeps its depth through JSON and a native Word TOC field",async()=>{
  const json=JSON.parse(source);
  json.content.unshift({type:"tableOfContents",attrs:{depth:4}},
    {type:"heading",attrs:{level:4},content:[{type:"text",text:"Lampiran khusus"}]});
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const xml=strFromU8(unzipSync(new Uint8Array(data))["word/document.xml"]);
  assert.match(xml,/TOC [^<]*1-4/);
  assert.equal(xml.match(/Lampiran khusus/g)?.length,2);
  const fresh=importDocx("daftar-isi.docx",data,schema,band).file;
  assert.equal(fresh.body.content[0].type,"tableOfContents");
  assert.equal(fresh.body.content[0].attrs.depth,4);
  json.content[0].attrs.depth=20;
  assert.throws(()=>open(JSON.stringify(json)));
});

test("DOCX contains the current document without the private review baseline",async()=>{
  const file=open(source);
  file.body.attrs={reviewBase:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"PRIVATE_OLD_TEXT"}]}]}};
  const {data,warnings}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  assert.ok(warnings.some(w=>w.includes("revisions")));
  const archive=unzipSync(new Uint8Array(data));
  for(const bytes of Object.values(archive)) assert.ok(!strFromU8(bytes).includes("PRIVATE_OLD_TEXT"));
});

test("import and re-export formatted text, merged cells and an embedded PNG from python-docx",async()=>{
  const {file}=importDocx("report.docx",readFileSync("scripts/fixtures/word-report.docx"),schema,band);
  assert.equal(file.title,"Laporan Tim");
  const nodes=file.body.content;
  assert.equal(nodes[0].type,"heading");
  assert.equal(nodes[1].attrs["text-align"],"center");
  const marks=nodes[1].content[1].marks;
  assert.ok(marks.some(m=>m.type==="bold"));
  assert.equal(marks.find(m=>m.type==="fontStyle").attrs.color,"#185ABD");
  assert.equal(nodes.find(n=>n.type==="bulletList").content.length,2);
  assert.equal(nodes.find(n=>n.type==="table").content[1].content[0].attrs.rowspan,2);
  assert.ok(nodes.some(n=>n.type==="pageBreak"));
  assert.match(nodes.find(n=>n.type==="picture").attrs.src,/^data:image\/png;base64,/);
  assert.equal(file.settings.margins.left,2);
  assert.equal(file.footer.documents["0/default"].content[0].content[0].text,"Arsip eksternal");
  const {data,warnings}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  assert.deepEqual(warnings,[]);
  const roundtrip=importDocx("reopened.docx",data,schema,band).file.body.content;
  assert.equal(roundtrip.find(n=>n.type==="table").content[1].content[0].attrs.rowspan,2);
  assert.equal(roundtrip.find(n=>n.type==="picture").attrs.src,nodes.find(n=>n.type==="picture").attrs.src);
  assert.equal(roundtrip.find(n=>n.type==="bulletList").content.length,2);
  assert.equal(roundtrip[1].content[1].marks.find(m=>m.type==="fontStyle").attrs["font-size"],"14pt");
  if(process.env.AKSARADOC_WRITE_SAMPLE==="1") writeFileSync("dist/word-sample.docx",new Uint8Array(data));
});

test("export an editable Word package and reopen its layout, text, lists and fields",async()=>{
  const file=open(source);
  const p=text=>({type:"paragraph",content:[{type:"text",text}]});
  file.body.content.push({type:"orderedList",content:[{type:"listItem",content:[p("Rincian")]}]},
    {type:"table",content:[{type:"tableRow",content:[{type:"tableHeader",content:[p("Judul kolom")]}]}]},
    {type:"paragraph",content:[{type:"text",text:"Situs",marks:[{type:"link",attrs:{href:"https://example.org/"}}]}]});
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const archive=unzipSync(new Uint8Array(data));
  assert.ok(archive["[Content_Types].xml"]);
  const xml=strFromU8(archive["word/document.xml"]);
  assert.match(xml,/w:tblHeader/);
  assert.match(xml,/w:hyperlink/);
  assert.match(xml,/w:orient="landscape"/);
  assert.ok(Object.entries(archive).some(([name,bytes])=>name.startsWith("word/footer") && strFromU8(bytes).includes("PAGE")));
  const result=importDocx("test.docx",data,schema,band).file;
  assert.equal(result.title,file.title);
  assert.equal(result.settings.paper,"A5");
  assert.equal(result.settings.columns,2);
  assert.ok(result.settings.landscape);
  assert.ok(result.body.content.some(n=>n.type==="orderedList"));
  assert.ok(result.body.content.some(n=>n.type==="pageBreak"));
  assert.equal(result.body.content.at(-1).content[0].marks.find(m=>m.type==="link").attrs.href,"https://example.org/");
  assert.equal(result.header.documents["0/first"].content[0].content[0].text,"Kop utama");
  assert.ok(JSON.stringify(result.footer).includes("pageField"));
});
test("reject damaged archives and packages with no Word body",()=>{
  for(const bytes of [new Uint8Array([1,2]),zipSync({"word/document.xml":strToU8("<other/>")})])
    assert.throws(()=>importDocx("broken.docx",bytes,schema,band));
});

test("save and reopen the full document including running parts",()=>{
  const file=open(source);
  assert.equal(file.settings.columns,2);
  assert.equal(file.settings.landscape,true);
  assert.equal(file.settings.differentFirst,true);
  assert.equal(file.body.content[1].type,"pageBreak");
  assert.equal(file.header.documents["0/first"].content[0].content[0].text,"Kop utama");
  const doc=snapshot({...file.settings,title:file.title},{
    body:{getJSON:()=>file.body},header:{exportPart:()=>file.header},footer:{exportPart:()=>file.footer},
  });
  assert.deepEqual(open(JSON.stringify(doc)),file);
  assert.equal(open(JSON.stringify(blankDocument().body)).title,"file");
});

test("reject invalid content, layout and running parts before switching sessions",()=>{
  for(const bad of ["{","null","{}",source.replace('"columns":2','"columns":0'),
    source.replace('"0/first"','"unknown"'),source.replace('"pageBreak"','"missingNode"')]) {
    assert.throws(()=>open(bad));
  }
});

function memory() {
  const map=new Map();
  return {get length(){return map.size;},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
    setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
test("separate draft sessions and scopes survive reload without overwriting each other",()=>{
  const storage=memory(),a=draftStore(storage,"one"),b=draftStore(storage,"two");
  const key=a.createKey(),other=a.createKey();
  a.save(key,JSON.parse(source));
  a.save(other,{title:"New"});
  a.toggle(false);
  const reload=draftStore(storage,"one");
  assert.equal(reload.enabled(),false);
  assert.equal(reload.list().length,2);
  assert.deepEqual(open(reload.load(key)),open(source));
  assert.equal(b.enabled(),true);
  assert.deepEqual(b.list(),[]);
  assert.throws(()=>b.load(key));
  reload.remove(other);
  assert.equal(reload.list()[0].key,key);
});
test("failed autosave preserves the last good revision and bad drafts stay isolated",()=>{
  const storage=memory(),store=draftStore(storage,"editor"),key=store.createKey();
  store.save(key,JSON.parse(source));
  storage.setItem(store.createKey(),"{");
  storage.setItem=()=>{throw new Error("Quota exceeded");};
  assert.throws(()=>store.save(key,{title:"newer"}),/Quota/);
  assert.equal(store.list()[1].time,0);
  assert.deepEqual(open(store.load(key)),open(source));
});
