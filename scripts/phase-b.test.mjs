import test from "node:test";
import assert from "node:assert/strict";
import {window,host,act,render,get,body,click,press} from "./editor-dom.mjs";

const settle=(ms=45)=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,ms));});
const mouse=(el,type,x,y)=>el.dispatchEvent(new window.MouseEvent(type,{clientX:x,clientY:y,bubbles:true,cancelable:true}));
window.HTMLElement.prototype.setPointerCapture=()=>{};
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
async function drag(selector,x,y=0){
  const el=get(selector);
  assert.ok(el,selector);
  await act(async()=>{
    mouse(el,"pointerdown",100,10);
    mouse(el,"pointermove",100+x,10+y);
    mouse(el,"pointerup",100+x,10+y);
  });
  await settle();
}
test("A4 margins, independent first and hanging indents, combined left and right",async()=>{
  await render({defaultContent:"<p>Test</p>"});
  await settle();
  assert.equal(parseFloat(get(".first").style.left),96);
  assert.ok(Math.abs(parseFloat(get(".horizontal.aksara-ruler").style.width)-21*96/2.54)<0.01);
  await drag(".ruler-marker.first",96);
  assert.equal(get(".aksara-body p").style.textIndent,"2.54cm");
  await drag(".hanging",48);
  assert.equal(get(".aksara-body p").style.textIndent,"1.27cm");
  await drag(".left-indent",48);
  await drag(".right-indent",-48);
  const style=get(".aksara-body p").style;
  assert.equal(style.marginLeft,"2.54cm");
  assert.equal(style.textIndent,"1.27cm");
  assert.equal(style.marginRight,"1.27cm");
});
test("tab selector, insert Tab, drag out and double-click Page Setup",async()=>{
  const ruler=get(".horizontal.aksara-ruler");
  ruler.getBoundingClientRect=()=>new window.DOMRect(0,0,794,20);
  await click(get(".aksara-corner"));
  await act(async()=>{mouse(ruler,"click",288,10);});
  await settle(400);
  assert.equal(get(".tab-stop").title,"Center Tab Stop");
  await press(body(),"Tab");
  await settle();
  assert.ok(get("[data-tab-space]"));
  await drag(".tab-stop",10,40);
  assert.equal(get(".tab-stop"),null);
  await act(async()=>{mouse(ruler,"click",290,10);mouse(ruler,"dblclick",290,10);});
  assert.ok(get('dialog[aria-label="Page Setup"]'));
  await click(get('dialog [aria-label="Close"]'));
  await settle(400);
  assert.equal(get(".tab-stop"),null);
});
test("readOnly locks ruler controls",async()=>{
  await render({readOnly:true});
  assert.equal(get(".ruler-marker"),null);
  assert.ok(get(".aksara-corner").disabled);
});
test("active cell sets origin and row and column boundaries resize the document",async()=>{
  const original=window.HTMLElement.prototype.getBoundingClientRect;
  window.HTMLElement.prototype.getBoundingClientRect=function(){
    if(this.tagName==="TD") return new window.DOMRect(96+this.cellIndex*200,96+this.parentElement.rowIndex*40,200,40);
    return original.call(this);
  };
  try {
    await render();
    await render({defaultContent:"<table><tbody>"+ "<tr><td><p>A</p></td><td><p>B</p></td></tr>".repeat(2)+"</tbody></table>"});
    await settle();
    assert.equal(host.querySelectorAll(".horizontal .table-edge").length,2);
    assert.equal(host.querySelectorAll(".vertical .table-edge").length,2);
    assert.equal(get(".right-indent").style.left,"296px");
    await drag(".horizontal .table-edge",24);
    assert.deepEqual(Array.from(body().querySelectorAll("td"),td=>td.dataset.colwidth),["224","176","224","176"]);
    await drag(".vertical .table-edge",0,20);
    assert.equal(body().querySelector("tr").style.height,"60px");
  } finally {window.HTMLElement.prototype.getBoundingClientRect=original;}
});
