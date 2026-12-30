import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import { getSchema, getText, getTextSerializersFromSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {EditorState} from "@tiptap/pm/state";
import {searchPlugin,configureSearch,navigate,searchKey} from "../src/editor/search.ts";
import {spellingPlugin} from "../src/editor/spelling.ts";
import {NoteReference} from "../src/editor/notes.ts";
import {reviewPlugin} from "../src/editor/review.ts";

const schema=getSchema([StarterKit,NoteReference]);
const count=3000;
const blocks=Array.from({length:count},(_,i)=>{
  const text="Peserta menulis laporan singkat tentang kegiatan di lingkungan sekolah. ".repeat(3)+
    (i%10===0?"Lampiran ":"")+"Nomor "+i;
  return schema.node("paragraph",null,schema.text(text));
});
const doc=schema.node("doc",null,blocks);
const original=doc=>getText(doc,{textSerializers:getTextSerializersFromSchema(schema)}).match(/\S+/g)?.length??0;
import {wordCount} from "../src/editor/wordCount.ts";
const expected=original(doc);
function session(search){
  const plugins=[searchPlugin(),spellingPlugin(),reviewPlugin(),...NoteReference.config.addProseMirrorPlugins()];
  let state=EditorState.create({doc,plugins});
  if(search) state=state.apply(configureSearch(state,{query:"Lampiran"}));
  return state;
}
function measure(setup,step) {
  const samples=[];
  for(let i=0;i<8;i++) {
    let state=setup();
    const begin=performance.now();
    for(let j=0;j<20;j++) state=step(state,j);
    const elapsed=(performance.now()-begin)/20;
    if(i) samples.push(elapsed);
    assert.equal(wordCount(state.doc),expected);
    assert.equal(original(state.doc),expected);
  }
  return +samples.sort((a,b)=>a-b)[3].toFixed(4);
}
const edit=(state,i)=>{
  const pos=state.doc.content.size-1;
  const next=state.apply(state.tr.insertText(String(i%10),pos-1,pos));
  assert.equal(wordCount(next.doc),expected);
  return next;
};
const result={node:process.version,paragraphs:count,words:expected,
  unchangedWordCountMs:measure(()=>session(false),s=>{assert.equal(wordCount(s.doc),expected);return s}),
  editMs:measure(()=>session(false),edit),
  editWithSearchMs:measure(()=>session(true),edit),
  navigateWithCountMs:measure(()=>session(true),s=>{
    const next=s.apply(navigate(s,1));
    assert.equal(searchKey.getState(next).hits.length,300);
    assert.equal(wordCount(next.doc),expected);
    return next;
  })};
console.log(JSON.stringify(result,null,2));
