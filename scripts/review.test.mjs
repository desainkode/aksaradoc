import test from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@tiptap/pm/state";
import { history, undo, redo } from "@tiptap/pm/history";
import { ReviewExtension, reviewKey, reviewPlugin, toggleTracking, decide } from "../src/editor/review.ts";
import { createServer } from "vite";

const p=text=>schema.node("paragraph",null,text ? [schema.text(text)] : []);
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
const {readDocument}=await vite.ssrLoadModule("/src/editor/documentFile.ts");
const {documentNodes}=await vite.ssrLoadModule("/src/editor/documentNodes.ts");
const schema=getSchema([StarterKit,...documentNodes,ReviewExtension]);
await vite.close();
const open=json=>schema.nodeFromJSON(readDocument("test.json",JSON.stringify(json),schema,schema).body);

function setup(doc) {
  let state=EditorState.create({doc,plugins:[history(),reviewPlugin()]});
  const apply=tr=>{state=state.apply(tr); state.doc.check()};
  return {
    get state(){return state},
    get review(){return reviewKey.getState(state)},
    get text(){return state.doc.textContent},
    start:()=>apply(toggleTracking(state)),
    edit:(text,from,to=from)=>apply(state.tr.insertText(text,from,to)),
    resolve:(accept,index)=>apply(decide(state,accept,reviewKey.getState(state).changes[index])),
    apply,
  };
}
const sample=(...texts)=>setup(schema.node("doc",null,texts.map(p)));

test("tracking is opt-in, adjacent typing merges and a reverted change disappears",()=>{
  const v=sample("lama");
  v.edit("!",5);
  assert.equal(v.review.changes.length,0);
  v.start();
  v.edit("a",1);
  v.edit("b",2);
  assert.equal(v.review.changes.length,1);
  assert.equal(toggleTracking(v.state),null);
  v.edit("",1,3);
  assert.equal(v.review.changes.length,0);
  v.start();
  assert.equal(v.review.base,null);
});
test("accept and reject independently after JSON reopen, including undo and redo",()=>{
  const v=sample("pagi","malam");
  v.start();
  v.edit("sore",1,5);
  v.edit("!",12);
  const w=setup(open(v.state.doc.toJSON()));
  assert.equal(w.review.changes.length,2);
  w.resolve(true,0);
  assert.equal(w.review.changes.length,1);
  w.resolve(false,0);
  assert.equal(w.text,"soremalam");
  assert.equal(w.review.changes.length,0);
  assert.ok(undo(w.state,w.apply));
  assert.equal(w.text,"soremalam!");
  assert.ok(redo(w.state,w.apply));
  assert.equal(w.text,"soremalam");
});
test("reject deletion restores marks, formatting alone can also be reviewed",()=>{
  const v=sample("teks");
  v.apply(v.state.tr.addMark(1,5,schema.mark("bold")));
  v.start();
  v.edit("",1,5);
  assert.equal(v.review.changes[0].fromB,v.review.changes[0].toB);
  v.resolve(false,0);
  assert.ok(v.state.doc.rangeHasMark(1,5,schema.marks.bold));
  v.apply(v.state.tr.removeMark(1,5,schema.marks.bold));
  assert.equal(v.review.changes.length,1);
  v.resolve(false,0);
  assert.ok(v.state.doc.rangeHasMark(1,5,schema.marks.bold));
});
test("structural edits are reversible and both bulk decisions end the session",()=>{
  const v=sample("awal","akhir");
  v.start();
  v.apply(v.state.tr.insert(6,p("baru")));
  assert.equal(v.review.changes[0].block,true);
  v.resolve(false,0);
  assert.equal(v.text,"awalakhir");
  v.edit("X",1);
  v.resolve(false);
  assert.equal(v.text,"awalakhir");
  assert.equal(v.review.base,null);
  assert.ok(undo(v.state,v.apply));
  assert.equal(v.review.changes.length,1);
  v.resolve(true);
  assert.equal(v.text,"Xawalakhir");
  assert.equal(v.state.doc.attrs.reviewBase,null);
});
test("invalid or nested review snapshots are rejected, current body still validated",()=>{
  const v=sample("ok");
  v.start();
  const invalid={type:"heading",attrs:{level:7}};
  for(const part of ["base","current","nested"]) {
    const json=JSON.parse(JSON.stringify(v.state.doc.toJSON()));
    if(part==="nested") json.attrs.reviewBase.attrs={reviewBase:{}};
    else (part==="base"?json.attrs.reviewBase:json).content=[invalid];
    assert.throws(()=>open(json));
  }
});
test("emoji changes never split a surrogate pair",()=>{
  const v=sample("😀");
  v.start();
  v.edit("😃",1,3);
  v.resolve(false,0);
  assert.equal(v.text,"😀");
});

test("table edits stay grouped, comments survive reopening and can be rejected",()=>{
  const table=schema.node("table",null,[schema.node("tableRow",null,[
    schema.node("tableCell",null,[p("data")])])]);
  const v=setup(schema.node("doc",null,[p("judul"),table]));
  v.start();
  v.apply(v.state.tr.addMark(1,6,schema.mark("comment",{title:"Periksa lagi"})));
  v.edit("isi",11,15);
  const w=setup(open(v.state.doc.toJSON()));
  assert.equal(w.review.changes.length,2);
  assert.equal(w.review.changes[1].block,true);
  w.resolve(false,1);
  assert.equal(w.text,"juduldata");
  assert.equal(w.state.doc.nodeAt(1).marks[0].attrs.title,"Periksa lagi");
  w.resolve(false,0);
  assert.equal(w.state.doc.nodeAt(1).marks.length,0);
});
