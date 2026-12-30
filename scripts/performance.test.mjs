import test from "node:test";
import assert from "node:assert/strict";
import { getSchema, getText, getTextSerializersFromSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EditorState } from "@tiptap/pm/state";
import { wordCount } from "../src/editor/wordCount.ts";
import { NoteReference } from "../src/editor/notes.ts";
import { lastFittingRow } from "../src/editor/flow.ts";
import { configureSearch, navigate, searchPlugin, searchKey } from "../src/editor/search.ts";

const schema=getSchema([StarterKit,NoteReference]);
const paragraph=(...children)=>schema.node("paragraph",null,children);
const original=doc=>getText(doc,{textSerializers:getTextSerializersFromSchema(schema)}).match(/\S+/g)?.length??0;

test("cached word counts match TipTap for mixed marks, breaks, notes and lists",()=>{
  const doc=schema.node("doc",null,[paragraph(schema.text("se"),schema.text("kolah",[schema.mark("bold")]),
    schema.node("hardBreak"),schema.text("📚 satu"),schema.node("noteReference",{text:"abaikan"})),
    schema.node("bulletList",null,[schema.node("listItem",null,[paragraph(schema.text("dua tiga"))])]),
    schema.node("codeBlock",null,schema.text("empat\nlima")),paragraph()]);
  assert.equal(wordCount(doc),original(doc));
  const state=EditorState.create({doc});
  const edited=state.tr.insertText("dua kata ",1).doc;
  assert.equal(wordCount(edited),original(edited));
  assert.equal(wordCount(edited)-wordCount(doc),2);
  assert.equal(wordCount(doc),original(doc));
});

test("large document edits reuse untouched paragraphs and preserve search offsets",()=>{
  const doc=schema.node("doc",null,Array.from({length:3000},(_,i)=>paragraph(schema.text("bagian "+i))));
  let state=EditorState.create({doc,plugins:[searchPlugin()]});
  assert.equal(wordCount(doc),6000);
  state=state.apply(configureSearch(state,{query:"bagian 29"}));
  const before=searchKey.getState(state).hits;
  assert.equal(before.length,111);
  state=state.apply(state.tr.insertText("judul ",1));
  assert.equal(wordCount(state.doc),6001);
  assert.equal(state.doc.lastChild,doc.lastChild);
  assert.equal(searchKey.getState(state).hits[0].from,before[0].from+6);
  for(let i=0;i<10;i++) state=state.apply(navigate(state,1));
  const {highlights,hits,index}=searchKey.getState(state);
  assert.equal(highlights.find().length,hits.length);
  assert.deepEqual(highlights.find().filter(d=>d.type.attrs.class==="search-current").map(d=>d.from),[hits[index].from]);
});

test("table probes respect every legal split, even if no row fits",()=>{
  const ends=Array.from({length:64},(_,i)=>2*i+3);
  for(let from=0;from<ends.length;from++)
    for(let last=from-1;last<ends.length;last++)
      assert.equal(lastFittingRow(ends,from,end=>end<=(ends[last]??0)),last);
});

test("measuring a long table only renders bounded candidate windows",()=>{
  const ends=Array.from({length:10000},(_,i)=>i+1);
  let index=0,work=0,pages=0;
  while(index<ends.length) {
    const last=lastFittingRow(ends,index,end=>{work+=end-index;return end-index<=20});
    index=last+1;
    pages++;
  }
  assert.equal(pages,500);
  assert.ok(work<ends.length*10);
});
