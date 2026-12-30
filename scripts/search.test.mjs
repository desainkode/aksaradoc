import test from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@tiptap/pm/state";
import { history, undo, redo } from "@tiptap/pm/history";
import { searchPlugin, searchKey, configureSearch, navigate, replaceText } from "../src/editor/search.ts";

const schema=getSchema([StarterKit]);
const p=(...nodes)=>schema.node("paragraph",null,nodes);
function setup(...blocks) {
  let state=EditorState.create({doc:schema.node("doc",null,blocks),plugins:[searchPlugin(),history()]});
  const apply=tr=>{state=state.apply(tr)};
  return {
    get state(){return state},
    get result(){return searchKey.getState(state)},
    get text(){return state.doc.textContent},
    search:opts=>apply(configureSearch(state,opts)),
    go:n=>apply(navigate(state,n)),
    replace:(value,all=false)=>apply(replaceText(state,value,all)),
    apply,
  };
}
test("literal search, case and Unicode word boundaries",()=>{
  const v=setup(p(schema.text("Kata katakan kata ékata kata_1 kata2 (kata) [a.+]")));
  v.search({query:"kata"});
  assert.equal(v.result.hits.length,7);
  v.search({whole:true});
  assert.equal(v.result.hits.length,3);
  v.search({matchCase:true});
  assert.equal(v.result.hits.length,2);
  v.search({whole:false,query:"[a.+]"});
  assert.equal(v.result.hits.length,1);
  v.search({query:""});
  assert.equal(navigate(v.state,1),null);
  assert.equal(replaceText(v.state,"x",true),null);
});
test("navigation wraps, selects exact offsets and keeps highlights out of JSON",()=>{
  const v=setup(p(schema.text("😀 tes")),p(schema.text("tes")));
  const before=v.state.doc.toJSON();
  v.search({query:"tes"});
  assert.equal(v.result.highlights.find().length,2);
  v.go(-1);
  assert.equal(v.result.index,1);
  assert.equal(v.state.selection.from,v.result.hits[1].from);
  v.go(1);
  assert.equal(v.state.selection.from,4);
  assert.deepEqual(v.state.doc.toJSON(),before);
  v.apply(v.state.tr.setMeta(searchKey,{clear:true}));
  assert.equal(v.result.highlights.find().length,0);
});
test("search crosses formatting but respects hard breaks and paragraphs",()=>{
  const v=setup(p(schema.text("ba",[schema.mark("bold")]),schema.text("ca ba"),schema.node("hardBreak"),schema.text("ca ba")),p(schema.text("ca")));
  v.search({query:"baca"});
  assert.equal(v.result.hits.length,1);
  v.replace("lihat");
  assert.equal(v.state.doc.firstChild.firstChild.text,"lihat");
  assert.equal(v.state.doc.firstChild.firstChild.marks[0].type.name,"bold");
});
test("replace all stays inside mapped selection and undoes as one edit",()=>{
  const v=setup(p(schema.text("ab ab ab ab")));
  v.search({query:"ab",scope:{from:4,to:9}});
  v.go(1);
  v.replace("ab123",true);
  assert.equal(v.text,"ab ab123 ab123 ab");
  assert.deepEqual(v.result.scope,{from:4,to:15});
  assert.equal(v.result.hits.length,2);
  assert.ok(undo(v.state,v.apply));
  assert.equal(v.text,"ab ab ab ab");
  assert.deepEqual(v.result.scope,{from:4,to:9});
  assert.ok(redo(v.state,v.apply));
  assert.equal(v.text,"ab ab123 ab123 ab");
});
test("replace advances past inserted text, deletion and changes refresh results",()=>{
  const v=setup(p(schema.text("x x")));
  v.search({query:"x"});
  v.replace("xx");
  assert.equal(v.result.index,2);
  v.replace("");
  assert.equal(v.text,"xx ");
  v.replace("",true);
  assert.equal(v.text," ");
  v.apply(v.state.tr.insertText("x",1));
  assert.equal(v.result.hits.length,1);
});
