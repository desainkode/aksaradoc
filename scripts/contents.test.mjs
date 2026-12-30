import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { JSDOM } from "jsdom";

const {window}=new JSDOM("<!doctype html><body></body>",{pretendToBeVisual:true});
globalThis.window=window;
for(const name of ["document","Node","Element","HTMLElement","MutationObserver","getComputedStyle","requestAnimationFrame","cancelAnimationFrame","DOMParser"]) globalThis[name]=window[name];
window.HTMLElement.prototype.scrollIntoView=()=>{};
window.Range.prototype.getClientRects=()=>[];
window.Range.prototype.getBoundingClientRect=()=>new window.DOMRect();
// Give each print column a deterministic capacity of three rows.
Object.defineProperties(window.HTMLElement.prototype,{
  clientHeight:{get(){return this.classList.contains("print-column")?
    60-(this.parentElement.nextElementSibling?.childElementCount??0)*20:0}},
  offsetHeight:{get(){return this.classList.contains("note-footnotes")?this.childElementCount*20:0}},
  scrollHeight:{get(){return this.childElementCount*20}},
});
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const load=file=>vite.ssrLoadModule("/src/editor/"+file+".ts");
const {documentNodes}=await load("documentNodes");
const {outline,setContents,renderContents}=await load("contents");
const {collectNotes,saveNote,removeNote}=await load("notes");
const {Pagination}=await load("pagination");
const {columnLayout}=await load("columnLayout");
const {paginate}=await load("print");
const {defaults}=await load("workspace");
await vite.close();
const {Editor}=await import("@tiptap/react");
const {default:StarterKit}=await import("@tiptap/starter-kit");
const h=(level,text)=>({type:"heading",attrs:{level},content:[{type:"text",text}]});
const toc={type:"tableOfContents",attrs:{depth:3}};
function setup(t,content) {
  const element=document.body.appendChild(document.createElement("div"));
  const editor=new Editor({element,extensions:[StarterKit,...documentNodes,Pagination],content:{type:"doc",content}});
  t.after(()=>{editor.destroy();element.remove()});
  const band={content:()=>null};
  return {editor,parts:{body:editor,header:band,footer:band}};
}

test("insert, change depth, remove and undo without duplicating headings",t=>{
  const {editor}=setup(t,[h(1,"A"),h(4,"B"),h(6,"C"),{type:"paragraph"}]);
  setContents(editor,3);
  assert.equal(editor.state.doc.firstChild.type.name,"tableOfContents");
  setContents(editor,6);
  assert.equal(editor.state.doc.childCount,5);
  assert.equal(editor.state.doc.firstChild.attrs.depth,6);
  assert.equal(editor.state.doc.textContent,"ABC");
  setContents(editor,null);
  assert.equal(editor.state.doc.childCount,4);
  editor.commands.undo();
  assert.equal(editor.state.doc.firstChild.attrs.depth,6);
});

const ref=(kind,text)=>({type:"noteReference",attrs:{kind,text}});
const paragraph=(...content)=>({type:"paragraph",content});
test("notes keep selection text, renumber independently, convert, delete and undo",t=>{
  const {editor}=setup(t,[paragraph({type:"text",text:"Data"})]);
  editor.commands.setTextSelection({from:1,to:5});
  assert.ok(saveNote(editor,"footnote","Satu"));
  assert.equal(editor.state.doc.textContent,"Data");
  assert.equal(collectNotes(editor.state.doc)[0].pos,5);
  assert.ok(saveNote(editor,"endnote","Dua"));
  assert.ok(saveNote(editor,"footnote","Tiga"));
  const labels=()=>Array.from(editor.view.dom.querySelectorAll("[data-note-kind]"),e=>e.dataset.label);
  assert.deepEqual(labels(),["1","E1","2"]);
  const first=collectNotes(editor.state.doc)[0];
  assert.ok(saveNote(editor,"endnote","Perubahan",first));
  assert.deepEqual(labels(),["E1","E2","1"]);
  removeNote(editor,collectNotes(editor.state.doc)[0]);
  assert.deepEqual(labels(),["E1","1"]);
  editor.commands.undo();
  assert.equal(collectNotes(editor.state.doc)[0].text,"Perubahan");
});

test("footnotes move with their references, endnotes follow body, widgets stay out of JSON",t=>{
  const {parts,editor}=setup(t,[paragraph(),paragraph(),paragraph(ref("footnote","Asal data")),
    paragraph(ref("endnote","Tambahan"))]);
  const root=document.createElement("div");
  paginate(root,defaults,parts);
  assert.equal(root.children.length,3);
  assert.equal(root.children[0].querySelector(".note-footnotes").textContent,"");
  assert.equal(root.children[1].querySelector(".note-footnotes .note-text").textContent,"Asal data");
  assert.equal(root.children[2].querySelector(".print-column .note-endnote .note-text").textContent,"Tambahan");
  editor.commands.deleteRange({from:0,to:2});
  paginate(root,defaults,parts);
  assert.equal(root.children[0].querySelector(".note-footnotes .note-text").textContent,"Asal data");
  const json=editor.getJSON();
  columnLayout(editor,defaults,parts,22);
  assert.equal(editor.view.dom.querySelectorAll(".note-copy").length,2);
  assert.deepEqual(editor.getJSON(),json);
});
test("live entries follow heading edits and clicking a duplicate title uses its position",t=>{
  const {editor}=setup(t,[toc,h(1,"Bab"),h(2,"Bab"),h(4,"Sub"),h(2,"  ")]);
  const root=editor.view.dom;
  renderContents(root,editor.state.doc);
  const rows=root.querySelectorAll(".toc-entry");
  assert.equal(rows.length,2);
  rows[1].click();
  assert.equal(editor.state.selection.from,outline(editor.state.doc)[1].pos+1);
  editor.commands.insertContent("Isi ");
  renderContents(root,editor.state.doc);
  assert.equal(root.querySelectorAll(".toc-entry")[1].textContent,"Isi Bab");
  assert.ok(!JSON.stringify(editor.getJSON()).includes("toc-entry"));
});
test("TOC continues across pages and links to each heading's actual first page",t=>{
  const {parts,editor}=setup(t,[toc,h(1,"A"),h(2,"B"),h(3,"C"),{type:"pageBreak",attrs:{kind:"Page"}},h(1,"D")]);
  const root=document.createElement("div");
  const report=paginate(root,defaults,parts);
  assert.equal(report.pages,4);
  const pages=el=>Array.from(el.querySelectorAll(".toc-number"),n=>n.textContent);
  assert.deepEqual(pages(root),["2","3","3","4"]);
  columnLayout(editor,defaults,parts,22);
  assert.deepEqual(pages(editor.view.dom),pages(root));
  assert.equal(editor.view.dom.querySelectorAll(".toc-entry.flow-block").length,4);
});
