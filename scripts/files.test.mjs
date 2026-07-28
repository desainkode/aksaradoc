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
const {splitTextRow,spanRows}=await vite.ssrLoadModule("/src/editor/rowFlow.ts");
const {removeColor}=await vite.ssrLoadModule("/src/editor/pictureEffects.ts");
const {readBrush,sides}=await vite.ssrLoadModule("/src/editor/pictureEditsData.ts");
const {initialCrop,full,layoutCrop,moveCrop,resizeLocked,spanX,spanY}=await vite.ssrLoadModule("/src/editor/cropGeometry.ts");
const {edgeGuides,wordLayerScale,wordLayerSource}=await vite.ssrLoadModule("/src/editor/word/edgeGuides.ts");
const {updatedBrush}=await vite.ssrLoadModule("/src/editor/word/background.ts");
await vite.close();

test("Fill and Fit preserve crop frame size and position across portrait and landscape presets",()=>{
  for(const aspect of [.5,1,2]){
    for(const ratio of [1,2/3,3/4,4/5,5/7,9/16,3/2,4/3,5/4,7/5,16/9]){
      const box=layoutCrop(initialCrop(full),aspect,ratio);
      assert.ok(Math.abs(spanX(box.box)*aspect/spanY(box.box)-ratio)<.0001);
      const fit=layoutCrop(box,aspect,"Fit");
      assert.ok(Object.values(fit.box).every(n=>n<=0));
      const fill=layoutCrop(fit,aspect,"Fill");
      assert.ok(Object.values(fill.box).every(n=>n>=0));
      for(const result of [fit,fill]){
        assert.ok(Math.abs(spanX(result.box)*result.scale-spanX(box.box))<2);
        assert.ok(Math.abs(spanY(result.box)*result.scale-spanY(box.box))<2);
        assert.ok(Math.abs(result.x+result.box.l*result.scale-box.box.l)<1);
        assert.ok(Math.abs(result.y+result.box.t*result.scale-box.box.t)<1);
      }
      const smaller=resizeLocked(box.box,"rb",-3200,-4400);
      assert.ok(Math.abs(spanX(smaller)*aspect/spanY(smaller)-ratio)<.0002);
    }
  }
  const fit=layoutCrop(layoutCrop(initialCrop(full),2,1),2,"Fit");
  assert.deepEqual(fit.box,{l:0,t:-50000,r:0,b:-50000});
  assert.deepEqual(moveCrop(fit.box,0,10000),{l:0,t:-40000,r:0,b:-60000});
});

test("Fit preserves very thin sources, full travel, signed bounds and preset precision",()=>{
  for(const factor of [21,22,32,125,512,8192]){
    for(const aspect of [factor,1/factor]){
      const preset=layoutCrop(initialCrop(full),aspect,1);
      const fit=layoutCrop(preset,aspect,"Fit");
      const inset=(1-factor)*50000;
      const expected=aspect>1?{l:0,t:inset,r:0,b:inset}:{l:inset,t:0,r:inset,b:0};
      assert.deepEqual(fit.box,expected);
      assert.deepEqual(sides(Object.values(expected).join(",")),expected);
      const moved=moveCrop(fit.box,1e10,1e10);
      assert.equal(moved.l,0);
      assert.equal(moved.t,0);
      assert.equal(Math.min(moved.r,moved.b),2*inset);
      assert.equal(spanX(moved),spanX(expected));
      assert.equal(spanY(moved),spanY(expected));
      assert.deepEqual(layoutCrop(fit,aspect,"Fit").box,expected);
    }
  }
  assert.equal(sides("-2147483649,0,0,0"),null);
  assert.equal(sides("-2147483648,0,2147483648,0"),null);
  assert.equal(sides("-12345678901,0,0,0"),null);
});

test("Word working copies respect resolution limits and preserve originals without a browser",async()=>{
  assert.equal(wordLayerScale(480,240),3);
  assert.equal(wordLayerScale(240,800),2);
  assert.equal(wordLayerScale(600,600),2);
  assert.equal(wordLayerScale(800,800),1);
  assert.equal(wordLayerScale(901,100),1);
  assert.equal(wordLayerScale(0,240),1);
  assert.equal(await wordLayerSource("original",480,240),"original");
});

test("Word edge guides stay on the correct side of gaps and do not overwrite manual strokes",()=>{
  for(const [w,h] of [[80,48],[48,80],[480,240]]){
    const pixels=new Uint8ClampedArray(w*h*4);
    for(let y=4;y<h-4;y++)for(let x=5;x<w-5;x++)
      if(x<w/3||x>2*w/3||y<h/3||y>2*h/3)pixels[(y*w+x)*4+3]=255;
    const guides=edgeGuides(pixels,w,h);
    assert.ok(guides.length<=96&&guides.some(m=>m.keep)&&guides.some(m=>!m.keep));
    for(const m of guides){
      for(let y=Math.round(m.y1*h/1e5);y<=Math.round(m.y2*h/1e5);y++)
        for(let x=Math.round(m.x1*w/1e5);x<=Math.round(m.x2*w/1e5);x++)
          assert.equal(pixels[(y*w+x)*4+3]===255,m.keep);
    }
    const state={w,h,auto:true,all:false,seed:0,tolerance:22,softness:5,guides,
      strokes:[{keep:true,radius:3,points:[{x:0,y:0}]}]};
    const xml=guides.slice(1).map(m=>'<'+(m.keep?'foreground':'background')+'Mark x1="'+m.x1+'" y1="'+m.y1+'" x2="'+m.x2+'" y2="'+m.y2+'"/>').join("");
    const effect=new DOMParser().parseFromString('<backgroundRemoval l="0" t="0" r="100000" b="100000"><foregroundMark x1="0" y1="0" x2="0" y2="0"/>'+xml+'</backgroundRemoval>',"application/xml").documentElement;
    const restored=readBrush(updatedBrush(JSON.stringify(state),effect));
    assert.deepEqual(restored.strokes,state.strokes);
    assert.deepEqual(restored.guides,guides.slice(1));
    assert.equal(readBrush(JSON.stringify({...state,guides:[{...guides[0],x1:-1}]})),null);
  }
  assert.deepEqual(edgeGuides(new Uint8ClampedArray(400).fill(255),10,10),[]);
});

test("rejects malformed brush history and empty crops, accepts padding",()=>{
  assert.equal(sides("60000,0,40000,0"),null);
  assert.equal(sides("0,0,1"),null);
  assert.deepEqual(sides("-300,0,10000,20"),{l:-300,t:0,r:10000,b:20});
  const data={w:80,h:50,auto:false,all:true,seed:8,softness:12,tolerance:23,
    strokes:[{keep:true,radius:5,points:[{x:2,y:3}]}]};
  assert.deepEqual(readBrush(JSON.stringify(data)),data);
  data.strokes[0].points.push({x:80,y:2});
  assert.equal(readBrush(JSON.stringify(data)),null);
  data.strokes[0].points[1].x=55;
  data.strokes[0].radius=1e-14;
  assert.equal(readBrush(JSON.stringify(data)),null);
});

test("Word edits and resets native background marks without reviving stale brush history",async()=>{
  const {file}=importDocx("report.docx",readFileSync("scripts/fixtures/word-report.docx"),schema,band);
  const attrs=file.body.content.find(n=>n.type==="picture").attrs;
  attrs.brushSource=attrs.src;
  attrs.brushState=JSON.stringify({w:480,h:240,auto:true,softness:20,all:false,seed:0,tolerance:32,strokes:[
    {keep:false,radius:10,points:[{x:48,y:24}]},{keep:true,radius:5,points:[{x:72,y:60},{x:96,y:60}]}]});
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const parts=unzipSync(new Uint8Array(data)),path="word/document.xml";
  const xml=strFromU8(parts[path]);
  assert.match(xml,/<a14:foregroundMark x1="15000".*<a14:backgroundMark x1="10000"/);
  function load(value){
    parts[path]=strToU8(value);
    return importDocx("native.docx",zipSync(parts).buffer,schema,band).file.body.content.find(n=>n.type==="picture").attrs;
  }
  assert.equal(load(xml).brushState,attrs.brushState);
  const changed=readBrush(load(xml.replace('x1="15000"','x1="23958"')).brushState);
  assert.equal(changed.strokes[0].points[0].x,115);
  assert.equal(changed.strokes[1].radius,10);
  const reset=load(xml.replace(/<a14:imgProps.*?<\/a14:imgProps>/,""));
  assert.equal(reset.brushState,null);
  assert.equal(reset.brushSource,null);
});

test("Word srcRect percent and integer values import and re-export independently",async()=>{
  const original=unzipSync(readFileSync("scripts/fixtures/word-report.docx"));
  const path="word/document.xml";
  const xml=strFromU8(original[path]);
  assert.ok(xml.includes("<pic:blipFill"));
  original[path]=strToU8(xml.replace(/<a:srcRect[^>]*\/>/g,"").replace("<a:stretch",'<a:srcRect l="12.5%" t="2000" r="-3%" b="4250"/><a:stretch'));
  const {file}=importDocx("cropped.docx",zipSync(original).buffer,schema,band);
  const attrs=file.body.content.find(n=>n.type==="picture").attrs;
  assert.equal(attrs.sideCrop,"12500,2000,-3000,4250");
  assert.equal(attrs.pictureBase,attrs.src);
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const output=unzipSync(new Uint8Array(data));
  assert.equal(output["customXml/item1.xml"],undefined);
  assert.match(strFromU8(output[path]),/<a:srcRect l="12500" t="2000" r="-3000" b="4250"/);
});

test("background selection respects enclosed detail, sample and tolerance",()=>{
  const pixels=new Uint8ClampedArray(5*5*4).fill(255);
  for(const i of [6,7,8,11,13,16,17,18])pixels[i*4]=0;
  pixels[4]=245;
  function alpha(seed,tolerance,all=false){
    const copy=pixels.slice();
    removeColor(copy,5,seed,tolerance,all);
    return i=>copy[i*4+3];
  }
  const connected=alpha(0,10);
  assert.equal(connected(1),0);
  assert.equal(connected(7),255);
  assert.equal(connected(12),255);
  assert.equal(alpha(0,9)(1),255);
  assert.equal(alpha(12,0)(12),0);
  assert.equal(alpha(0,10,true)(12),0);
});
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

test("list gallery marker formats survive Word export and import",async()=>{
  const json=JSON.parse(source);
  const item={type:"listItem",content:[{type:"paragraph",content:[{type:"text",text:"Sample"}]}]};
  json.content=[{type:"bulletList",attrs:{listPattern:"check"},content:[item]},
    {type:"orderedList",attrs:{"list-style-type":"upper-alpha"},content:[item]},
    {type:"orderedList",attrs:{listPattern:"alpha-paren"},content:[item]},
    {type:"orderedList",attrs:{listPattern:"outline"},content:[item]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const result=importDocx("lists.docx",data,schema,band).file.body.content;
  assert.deepEqual(result.map(n=>n.attrs.listPattern||n.attrs["list-style-type"]),["check","upper-alpha","alpha-paren","outline"]);
});

test("custom Word paragraph spacing, outline and pagination round trip",async()=>{
  const json=JSON.parse(source);
  json.content=["18pt","14pt","1.25"].map((line,i)=>({type:"paragraph",attrs:{"line-height":line,lineRule:i===1?"atLeast":null,
    "margin-top":"6pt","margin-bottom":"9pt",outline:"3",contextual:"1",keepNext:"1",keepLines:"1",widows:"0",pageBefore:"1"},
    content:[{type:"text",text:"Line"}]}));
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const result=importDocx("spacing.docx",data,schema,band).file.body.content;
  assert.deepEqual(result.map(p=>p.attrs["line-height"]),["18pt","14pt","1.25"]);
  assert.equal(result[1].attrs.lineRule,"atLeast");
  for(const key of ["margin-top","margin-bottom","outline","contextual","keepNext","keepLines","widows","pageBefore"])
    assert.equal(result[0].attrs[key],json.content[0].attrs[key],key);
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
test("automatic background palette removes two edge colors and softens the boundary",()=>{
  const data=new Uint8ClampedArray(5*5*4).fill(255);
  for(let y=0;y<5;y++)for(let x=0;x<5;x++)data[(y*5+x)*4]=x<2?0:255;
  data[12*4]=128;
  data[11*4]=20;
  removeColor(data,5,0,10,false,20,true);
  assert.equal(data[3],0);
  assert.equal(data[4*4+3],0);
  assert.equal(data[11*4+3],128);
  assert.equal(data[12*4+3],255);
});

test("native Word picture properties and original media survive import",async()=>{
  const {file}=importDocx("report.docx",readFileSync("scripts/fixtures/word-report.docx"),schema,band);
  const picture=file.body.content.find(node=>node.type==="picture");
  const pictureBase=picture.attrs.src;
  for(const projection of ["Perspective Left","Isometric Right","custom:-25,40,12"]){
    picture.attrs={...picture.attrs,src:"preview",pictureBase,angle:90,photoEffect:"Brighten",transparentColor:"123456",cropShape:"Star",projection};
    const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
    const xml=strFromU8(unzipSync(new Uint8Array(data))["word/document.xml"]);
    assert.match(xml,/<a:clrFrom><a:srgbClr val="123456"/);
    assert.match(xml,/<a:extrusionClr><a:srgbClr val="38475A"/);
    const restored=importDocx("picture.docx",data,schema,band).file.body.content.find(node=>node.type==="picture");
    for(const k of ["pictureBase","angle","photoEffect","transparentColor","cropShape","projection"])assert.equal(restored.attrs[k],picture.attrs[k],k);
  }
});
test("image size and right alignment survive Word export and import",async()=>{
  const {file}=importDocx("report.docx",readFileSync("scripts/fixtures/word-report.docx"),schema,band);
  const picture=file.body.content.find(node=>node.type==="picture");
  picture.attrs={...picture.attrs,align:"right",width:37.69};
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const restored=importDocx("picture.docx",data,schema,band).file.body.content.find(node=>node.type==="picture");
  assert.equal(restored.attrs.align,"right");
  assert.ok(Math.abs(restored.attrs.width-37.69)<0.15);
});
test("DOCX preserves native cell margins, fill, vertical alignment and individual borders",async()=>{
  const json=JSON.parse(source);
  const attrs={fill:"#f8d012",vertical:"middle",padding:"0.254cm 0.508cm 0cm 0.127cm",
    edgetop:"1.5pt dashed #112233",edgebottom:"none",edgeleft:"0.75pt solid #334455"};
  json.content=[{type:"table",content:[{type:"tableRow",content:[{type:"tableCell",attrs,
    content:[{type:"paragraph",content:[{type:"text",text:"One"}]}]}]}]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const cell=importDocx("styles.docx",data,schema,band).file.body.content[0].content[0].content[0];
  for(const [key,value] of Object.entries(attrs)) assert.equal(cell.attrs[key],value,key);
});
test("mixed rows cut between intact lists and nested tables",()=>{
  const p=text=>schema.node("paragraph",null,schema.text(text));
  const list=schema.node("bulletList",null,[schema.node("listItem",null,[p("item")])]);
  const nested=schema.node("table",null,[schema.node("tableRow",null,[schema.node("tableCell",null,[p("inner")])])]);
  const cell=schema.node("tableCell",null,[p("first"),list,nested,p("last")]);
  const row=schema.node("tableRow",null,[cell]);
  const parts=splitTextRow(row,r=>r.firstChild.childCount===1);
  assert.deepEqual(parts.map(x=>x.row.firstChild.firstChild.toJSON()),cell.content.content.map(x=>x.toJSON()));
  assert.equal(splitTextRow(row,r=>r.firstChild.firstChild.type.name!=="bulletList"&&r.firstChild.childCount===1),null);
});
test("cross-page rowspans retain column slots and only one copy of each value",()=>{
  const cell=(text,rowspan=1,colspan=1)=>schema.node("tableCell",{rowspan,colspan},[schema.node("paragraph",null,schema.text(text))]);
  const row=(...cells)=>schema.node("tableRow",null,cells);
  const table=schema.node("table",null,[row(cell("A",3,2),cell("B")),row(cell("C")),row(cell("D"))]);
  const rows=spanRows(table,0,3);
  const slice=rows(1,3);
  assert.equal(slice[0].firstChild.attrs.rowspan,2);
  assert.equal(slice[0].firstChild.attrs.colspan,2);
  assert.equal(slice[0].firstChild.textContent,"");
  assert.equal(rows(0,1)[0].firstChild.attrs.rowspan,1);
  assert.equal(slice.map(r=>r.textContent).join(""),"CD");
  assert.equal(table.firstChild.firstChild.attrs.rowspan,3);
});
test("DOCX preserves caption, percentage grid, alignment and merged header",async()=>{
  const json=JSON.parse(source);
  const cell=(text,colspan=1)=>({type:"tableCell",attrs:{colspan},content:[{type:"paragraph",content:[{type:"text",text}]}]});
  json.content=[{type:"table",attrs:{caption:"Quarterly totals",tableAlign:"right",repeatRows:"1",
    columns:JSON.stringify(["width:30%","width:5%","width:65%"])},content:[
      {type:"tableRow",content:[cell("Merged",2),cell("Heading")]},
      {type:"tableRow",content:[cell("Name"),cell(":"),cell("Value")]}]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const xml=strFromU8(unzipSync(new Uint8Array(data))["word/document.xml"]);
  assert.match(xml,/Quarterly totals/);
  assert.match(xml,/w:tblHeader/);
  const table=importDocx("grid.docx",data,schema,band).file.body.content[0];
  assert.equal(table.attrs.caption,"Quarterly totals");
  assert.equal(table.attrs.tableAlign,"right");
  assert.equal(table.content[0].content[0].attrs.colspan,2);
  assert.equal(table.content[0].content[0].type,"tableHeader");
  assert.deepEqual(JSON.parse(table.attrs.columns),["width:30%","width:5%","width:65%"]);
});
test("Word absolute grid widths stay physical and nested tables survive",async()=>{
  const json=JSON.parse(source);
  const inner={type:"table",attrs:{columns:JSON.stringify(["width:25%","width:75%"])},
    content:[{type:"tableRow",content:["Left","Right"].map(text=>({type:"tableCell",content:[
      {type:"paragraph",content:[{type:"text",text}]}]}))}]};
  json.content=[{type:"table",attrs:{columns:JSON.stringify(["width:2.54cm","width:144pt"])},
    content:[{type:"tableRow",content:[
      {type:"tableCell",content:[{type:"paragraph"}]},
      {type:"tableCell",content:[inner,{type:"paragraph"}]}]}]}];
  const file=open(JSON.stringify(json));
  const {data}=await exportDocx(file.body,{...file.settings,title:file.title},file.header,file.footer);
  const xml=strFromU8(unzipSync(new Uint8Array(data))["word/document.xml"]);
  const widths=Array.from(xml.matchAll(/<w:gridCol w:w="(\d+)"/g),m=>Number(m[1]));
  assert.deepEqual(widths,[1440,2880,720,2160]);
  const table=importDocx("nested.docx",data,schema,band).file.body.content[0];
  assert.deepEqual(table.content[0].content.map(c=>c.attrs.colwidth),[[96],[192]]);
  const nested=table.content[0].content[1].content[0];
  assert.deepEqual(JSON.parse(nested.attrs.columns),["width:25%","width:75%"]);
  assert.equal(nested.content[0].content[1].content[0].content[0].text,"Right");
});
test("oversized table row slices preserve all text, emoji, marks and independent cells",()=>{
  const cell=text=>schema.node("tableCell",null,text.map(t=>schema.node("paragraph",null,schema.text(t,[schema.mark("bold")]))));
  const row=schema.node("tableRow",null,[cell(["abc🙂def long phrase ".repeat(20),"Second line"]),cell(["Short"])]);
  const pieces=splitTextRow(row,part=>part.firstChild.textContent.length<=24);
  assert.ok(pieces.length>10);
  for(let i=0;i<2;i++) assert.equal(pieces.map(p=>p.row.child(i).textContent).join(""),row.child(i).textContent);
  for(const {row:part} of pieces) {
    assert.ok(part.textContent.isWellFormed());
    part.check();
    part.descendants(n=>{if(n.isText) assert.equal(n.marks[0].type.name,"bold")});
  }
  assert.equal(splitTextRow(row,()=>false),null);
  assert.equal(splitTextRow(schema.node("tableRow",{rowHeight:800},row.content),()=>true),null);
});
