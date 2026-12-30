import test from "node:test";
import assert from "node:assert/strict";
import { Schema } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { history, undo, undoDepth } from "@tiptap/pm/history";
import { Pagination, flowPages, setSpacing } from "../src/editor/pagination.ts";
import {nextSlot,tablePlan,tableSlice,textCut} from "../src/editor/flow.ts";

const schema=new Schema({nodes:{
  doc:{content:"paragraph+"},paragraph:{content:"text*"},text:{inline:true},
}});

function session(text) {
  const [plugin]=Pagination.config.addProseMirrorPlugins();
  const doc=schema.node("doc",null,[schema.node("paragraph",null,text?schema.text(text):null)]);
  const editor={
    state:EditorState.create({doc,plugins:[plugin,history()],selection:TextSelection.create(doc,1+text.length)}),
    view:{dispatch:tr=>{editor.state=editor.state.apply(tr);}},
    gaps:()=>plugin.getState(editor.state).find().map(d=>[d.from,d.spec.key]),
  };
  return editor;
}

// Synthetic line rectangles isolate the layout algorithm from installed fonts.
// Each line contains ten characters, each sheet holds four lines.
function layout(editor,scale=1,kind) {
  const content=editor.state.doc.textContent;
  const count=Math.ceil(content.length/10);
  const rect=(top,h)=>({top:scale*top+30,bottom:scale*(top+h)+30,height:scale*h});
  const text={nodeType:3,textContent:content};
  const body={getBoundingClientRect:()=>rect(0,0),closest:()=>({setAttribute(){},removeAttribute(){}})};
  const block={nodeType:1,parentNode:body,dataset:{},classList:{contains:()=>false},matches:()=>true,
    getBoundingClientRect:()=>rect(10,count*20)};
  const marker={...block,style:{},dataset:{break:kind},getBoundingClientRect:()=>rect(10+count*20,0)};
  body.children=body.childNodes=kind?[block,marker]:[block];
  editor.view.dom=body;
  editor.view.posAtDOM=(node,i)=>node===text?1+i:0;
  let offset=0;
  const line=i=>rect(12+i*20,16);
  globalThis.NodeFilter={SHOW_TEXT:4,SHOW_ELEMENT:1};
  globalThis.Node={TEXT_NODE:3};
  globalThis.getComputedStyle=()=>({lineHeight:"20px"});
  globalThis.document={
    createTreeWalker:()=>{let done=false;return {nextNode(){if(done)return null;done=true;return text;}};},
    createRange:()=>({
      selectNodeContents(){},getClientRects:()=>Array.from({length:count},(_,i)=>line(i)),
      setStart(node,i){offset=i;},setEnd(){},getBoundingClientRect:()=>line(Math.floor(offset/10)),
    }),
  };
  return flowPages(editor,scale,100,10,10,10);
}

test("typing past the final line adds a gap, deletion removes it, undo restores it",()=>{
  const e=session("a".repeat(40));
  assert.equal(layout(e).pages,1);
  e.view.dispatch(e.state.tr.insertText("b"));
  const before=e.state;
  assert.equal(layout(e).pages,2);
  assert.deepEqual(e.gaps(),[[41,"gap30"]]);
  assert.equal(e.state.doc,before.doc);
  assert.equal(e.state.selection.from,42);
  assert.equal(undoDepth(e.state),1);
  e.view.dispatch(e.state.tr.delete(41,42).setTime(Date.now()+5000));
  assert.equal(layout(e).pages,1);
  assert.deepEqual(e.gaps(),[]);
  assert.ok(undo(e.state,e.view.dispatch));
  assert.equal(layout(e).pages,2);
  assert.equal(e.state.doc.textContent,"a".repeat(40)+"b");
});

test("long text keeps the same boundaries across zoom levels and view changes",()=>{
  const e=session("a".repeat(165));
  for(const zoom of [0.5,1,1.25,1.5]) {
    assert.equal(layout(e,zoom).pages,5);
    assert.deepEqual(e.gaps().map(([pos])=>pos),[41,81,121,161]);
  }
  const stable=e.state;
  layout(e);
  assert.equal(e.state,stable);
  setSpacing(e,[]);
  assert.deepEqual(e.gaps(),[]);
  assert.equal(undoDepth(e.state),0);
});

test("manual page and odd/even section breaks account for automatic pages",()=>{
  const e=session("a".repeat(50));
  assert.deepEqual(layout(e,1,"Page"),{pages:3,starts:[]});
  assert.deepEqual(layout(e,1,"Next Page"),{pages:3,starts:[3]});
  assert.deepEqual(layout(e,1,"Odd Page"),{pages:3,starts:[3]});
  assert.deepEqual(layout(e,1,"Even Page"),{pages:4,starts:[4]});
});

test("columns fill in order and section breaks skip unused columns",()=>{
  for(let count=1;count<=6;count++) {
    let slot={page:1,column:0};
    for(let i=0;i<count*3;i++) {
      assert.deepEqual(slot,{page:1+Math.floor(i/count),column:i%count});
      slot=nextSlot(slot.page,slot.column,count);
    }
  }
  assert.deepEqual(nextSlot(1,0,3,"Page"),{page:2,column:0});
  assert.deepEqual(nextSlot(2,1,3,"Even Page"),{page:4,column:0});
  assert.deepEqual(nextSlot(3,1,3,"Odd Page"),{page:5,column:0});
  assert.deepEqual(nextSlot(2,1,3,"Continuous"),{page:2,column:1});
});

const tables=new Schema({nodes:{
  doc:{content:"table"},table:{content:"row+"},row:{content:"(cell|tableHeader)+"},
  cell:{attrs:{rowspan:{default:1}},content:"text*"},
  tableHeader:{attrs:{rowspan:{default:1}},content:"text*"},text:{inline:true},
}});
function row(value,header=false,rowspan=1) {
  return tables.node("row",null,[tables.node(header?"tableHeader":"cell",{rowspan},tables.text(value))]);
}

test("repeat headings without duplicating body rows or changing the source",()=>{
  const data=Array.from({length:90},(_,i)=>row(String(i+1)));
  const table=tables.node("table",null,[row("Title",true),row("Number",true),...data]);
  const {headers,ends}=tablePlan(table);
  assert.equal(headers,2);
  assert.equal(ends[0],3);
  const output=[];
  let start=0;
  for(const end of [27,52,77,92]) {
    const slice=tableSlice(table,start,end,headers);
    assert.equal(slice.child(0).textContent,"Title");
    assert.equal(slice.child(1).textContent,"Number");
    slice.forEach((r,_,i)=>{if(i>=headers)output.push(r);});
    start=end;
  }
  assert.deepEqual(output,data);
  assert.equal(table.childCount,92);
});

test("row spans stay together and a merged heading cannot be copied alone",()=>{
  const table=tables.node("table",null,[row("Key",true),row("A",false,2),row("B"),row("C")]);
  assert.deepEqual(tablePlan(table),{headers:1,ends:[3,4]});
  const merged=tables.node("table",null,[row("Key",true,2),row("A"),row("B")]);
  assert.deepEqual(tablePlan(merged),{headers:0,ends:[2,3]});
});

test("text boundaries preserve complete words and UTF-16 pairs",()=>{
  assert.equal(textCut(session("alpha beta").state.doc.firstChild,8),6);
  assert.equal(textCut(session("abc😀def").state.doc.firstChild,4),3);
});
