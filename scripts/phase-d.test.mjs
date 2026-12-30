import test from "node:test";
import assert from "node:assert/strict";
import {window,host,act,render,get,body,click} from "./editor-dom.mjs";

window.HTMLElement.prototype.hidePopover=function(){};
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
const wait=()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,60));});
const button=name=>get('button[aria-label="'+name+'"]');
const tool=async n=>{
  const b=button(n)??Array.from(host.querySelectorAll(".shape-tools button")).find(b=>b.textContent===n);
  assert.ok(b,n);await click(b);await wait();
};
const shape=()=>JSON.parse(body().querySelector("figure").dataset.adShape);
const mouse=(target,type,x,y)=>target.dispatchEvent(new window.MouseEvent(type,{clientX:x,clientY:y,bubbles:true,cancelable:true}));
async function drag(target,x,y,endX,endY){
  await act(async()=>{
    mouse(target,"pointerdown",x,y);
    mouse(window,"pointermove",endX,endY);
    mouse(window,"pointerup",endX,endY);
  });
  await wait();
}
let change;
async function start(){
  await render();
  await render({defaultContent:"<p>Draft</p>",onChange:data=>change=data});
  await tool("Insert");
}
test("Insert order and SVG gallery create editable Drawing Tools objects",async()=>{
  await start();
  const groups=host.querySelectorAll('.aksara-ribbon > .doc-tools > [role="group"]');
  assert.deepEqual(Array.from(groups,g=>g.getAttribute("aria-label")),["Pages","Tables","Illustrations","Media","Links","Comments","Header & Footer","Text","Symbols","eSignature"]);
  assert.ok(button("Star").querySelector("svg path"));
  await tool("Star");
  assert.equal(shape().kind,"Star");
  assert.equal(get("figure svg").namespaceURI,"http://www.w3.org/2000/svg");
  assert.equal(button("Shape Format").getAttribute("aria-selected"),"true");
  assert.equal(host.querySelectorAll(".shape-handle").length,8);
  assert.ok(button("Rotate Shape"));assert.ok(button("Layout Options"));
  await tool("Review");
  assert.ok(get('[role=group][aria-label="Notes"]'));
  assert.ok(get('[role=group][aria-label="Daftar Isi"]'));
});
test("move, rotated selection and zoom-aware resize persist in document units",async()=>{
  await start();await tool("Rectangle");
  await drag(get("figure path"),0,0,96,48);
  assert.equal(shape().x,2.54);
  assert.equal(shape().y,1.27);
  await tool("Zoom in");
  await drag(button("Resize se"),0,0,106,53);
  assert.equal(shape().w,6.55);
  assert.equal(get('[aria-label="Width (cm)"]').value,"6.55");
  await act(async()=>{
    const el=get('[aria-label="Width (cm)"]');
    el.value="5.25";el.dispatchEvent(new window.FocusEvent("focusout",{bubbles:true}));
  });
  await wait();
  assert.equal(shape().w,5.25);
  await drag(button("Rotate Shape"),215,0,340,131);
  assert.ok(shape().angle>80 && shape().angle<100,String(shape().angle));
});
test("shape text, fills, wrapping, stacking and HTML round trip",async()=>{
  await start();await tool("Oval");
  await tool("Gradient");await tool("Shadow");await tool("Square");
  await tool("Bring Forward");await tool("Edit Text");
  await act(async()=>{
    get("dialog textarea").value="A & B";
    get("dialog form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
  });
  await wait();
  assert.equal(get("figure text").textContent,"A & B");
  assert.equal(shape().layer,2);
  assert.equal(shape().effect,"Shadow");
  assert.equal(shape().wrap,"Square");
  assert.ok(get("figure linearGradient"));
  const saved=change.html;
  await render();await render({value:saved,readOnly:true});await wait();
  assert.equal(shape().text,"A & B");
  assert.equal(shape().paint,"Gradient");
  assert.equal(get(".shape-handle"),null);
  assert.equal(body().querySelectorAll("figure").length,1);
});
test("mini gallery inserts a second object and Selection Pane edits only its target",async()=>{
  await start();
  await tool("Star");
  await tool("Rectangle");
  assert.equal(body().querySelectorAll("figure").length,2);
  await tool("1. Star");
  await tool("Texture");
  await tool("Create Link");
  await act(async()=>{
    get("dialog input").value="https://example.org/";
    get("dialog form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
  });
  await wait();
  const [first,second]=body().querySelectorAll("figure");
  assert.equal(first.querySelector("a").getAttribute("href"),"https://example.org/");
  assert.ok(first.querySelector("pattern"));
  assert.equal(second.querySelector("pattern,a"),null);
  assert.equal(JSON.parse(second.dataset.adShape).kind,"Rectangle");
});
