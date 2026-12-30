import test from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { history, undo } from "@tiptap/pm/history";
import { correct, proofKey, spellingPlugin } from "../src/editor/spelling.ts";

const schema=getSchema([StarterKit]);
const paragraph=(...nodes)=>schema.node("paragraph",null,nodes);
function setup(...blocks) {
  const plugin=spellingPlugin();
  const doc=schema.node("doc",null,blocks);
  const view={
    state:EditorState.create({doc,selection:TextSelection.atEnd(doc),plugins:[plugin,history()]}),
    dispatch:tr=>{view.state=view.state.apply(tr)},
    config:opts=>view.dispatch(view.state.tr.setMeta(proofKey,opts)),
    get proof(){return proofKey.getState(view.state)},
    type(text){
      const {from,to}=view.state.selection;
      return plugin.props.handleTextInput(view,from,to,text);
    },
  };
  return view;
}

test("local suggestions preserve case and positions without serializing underlines",()=>{
  const v=setup(paragraph(schema.text("😀 Resiko, praktek!")),paragraph(schema.text("TERIMAKASIH.")));
  assert.deepEqual(v.proof.issues.map(i=>i.replacement),["Risiko","praktik","TERIMA KASIH"]);
  for(const i of v.proof.issues) assert.equal(v.state.doc.textBetween(i.from,i.to),i.word);
  assert.equal(v.proof.decorations.find().length,3);
  assert.ok(!JSON.stringify(v.state.doc.toJSON()).includes("aksara-typo"));
});
test("skip links, email, URLs, code, identifiers and mixed formatting",()=>{
  const v=setup(paragraph(schema.text("resiko.id https://resiko/ resiko@example.org x_resiko "),
    schema.text("resiko",[schema.mark("code")]),schema.text(" "),
    schema.text("resiko",[schema.mark("link",{href:"https://example.org"})]),
    schema.text(" res"),schema.text("iko",[schema.mark("bold")])),
    schema.node("codeBlock",null,schema.text("resiko")));
  assert.equal(v.proof.issues.length,0);
});
test("manual replacement preserves formatting and rejects stale suggestions",()=>{
  const v=setup(paragraph(schema.text("Ijin",[schema.mark("bold")])));
  const item=v.proof.issues[0];
  v.dispatch(correct(v.state,item));
  assert.equal(v.state.doc.textContent,"Izin");
  assert.equal(v.state.doc.firstChild.firstChild.marks[0].type.name,"bold");
  assert.equal(correct(v.state,item),null);
  assert.equal(v.proof.issues.length,0);
});
test("AutoCorrect requires opt-in and a separator, skips composition and supports Undo",()=>{
  const v=setup(paragraph(schema.text("Saya untk")));
  assert.equal(v.type(" "),false);
  v.config({auto:true});
  assert.equal(v.type("a"),false);
  v.composing=true;
  assert.equal(v.type(" "),false);
  v.composing=false;
  assert.equal(v.type(" "),true);
  assert.equal(v.state.doc.textContent,"Saya untuk ");
  assert.equal(v.state.selection.from,v.state.doc.content.size-1);
  assert.ok(undo(v.state,v.dispatch));
  assert.equal(v.state.doc.textContent,"Saya untk");
  assert.equal(v.type("."),true);
  assert.equal(v.state.doc.textContent,"Saya untuk.");
});
test("ignore and disable apply to all occurrences in this editor only",()=>{
  const block=paragraph(schema.text("Ijin ijin"));
  const a=setup(block), b=setup(block);
  a.config({ignored:new Set(["ijin"]),auto:true});
  assert.equal(a.proof.issues.length,0);
  assert.equal(b.proof.issues.length,2);
  a.config({ignored:new Set(),enabled:false});
  assert.equal(a.type(" "),false);
  a.config({enabled:true});
  assert.equal(a.proof.issues.length,2);
});
