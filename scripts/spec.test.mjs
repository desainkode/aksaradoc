import test from "node:test";
import assert from "node:assert/strict";
import {window,host,act,render,get,body,click} from "./editor-dom.mjs";
import {readFileSync} from "node:fs";

window.HTMLElement.prototype.hidePopover=function(){};
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
const wait=()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,60));});
const button=name=>get('button[aria-label="'+name+'"]');
const tool=async name=>{
  const b=button(name)??Array.from(host.querySelectorAll("button")).find(b=>b.textContent===name);
  assert.ok(b,name);await click(b);await wait();
};
const labels=selector=>Array.from(host.querySelectorAll(selector),el=>el.getAttribute("aria-label"));
const start=async(defaultContent="<p>Example</p>")=>{
  await render();await render({defaultContent,documentTitle:"Test"});await wait();
};
const style=window.document.createElement("style");
style.textContent=readFileSync("dist/lib/aksaradoc.css","utf8");
window.document.head.append(style);
test("five main tabs, auxiliary commands, page setup tabs and status metrics",async()=>{
  await start();
  assert.deepEqual(labels(".aksara-tabs [role=tab]"),["File","Home","Insert","Layout","View"]);
  assert.deepEqual(labels(".aksara-tabs [popover] button"),["Review","Mailings"]);
  const css=el=>window.getComputedStyle(get(el));
  assert.equal(css(".aksara-status").height,"24px");
  assert.equal(css(".aksara-status").fontSize,"11px");
  assert.equal(css(".aksara-ruler.horizontal").height,"20px");
  assert.equal(css(".aksara-ruler.vertical").width,"20px");
  assert.equal(css(".home-menu").zIndex,"60");
  assert.equal(get(".swatches").children.length,60);
  await tool("Layout");
  assert.deepEqual(labels(".aksara-ribbon > .doc-tools > [role=group]"),["Page Setup","Paragraph","Arrange"]);
  await tool("Page Setup");
  const tabs=Array.from(host.querySelectorAll("dialog section button[aria-pressed]"));
  assert.deepEqual(tabs.map(b=>b.textContent),["Margins","Paper","Layout"]);
  await click(tabs[2]);assert.ok(get('dialog input[max="6"]'));
  await click(get('dialog [aria-label="Close"]'));
});
test("Share fallback and native file share use the current document",async()=>{
  await start();
  await tool("Share");
  assert.ok(get('dialog[aria-label="Share document"]'));
  await click(get('dialog [aria-label="Close"]'));
  let data;
  Object.defineProperties(navigator,{canShare:{value:()=>true,configurable:true},share:{value:async d=>{data=d;},configurable:true}});
  try{
    await tool("Share");
    assert.equal(data.files[0].name,"Test.json");
    assert.equal(JSON.parse(await data.files[0].text()).content[0].content[0].text,"Example");
  }finally{delete navigator.canShare;delete navigator.share;}
});
test("Title is a paragraph style and Normal clears it",async()=>{
  await start();
  assert.deepEqual(labels(".style-gallery button"),["Normal","No Spacing","Heading 1","Heading 2","Title"]);
  await tool("Title");assert.ok(body().querySelector("p[data-title-style]"));
  await tool("Normal");assert.equal(body().querySelector("[data-title-style]"),null);
});
test("header and footer have contextual tabs and the body becomes inactive",async()=>{
  await start();
  await act(async()=>{get('[data-part="header"]').dispatchEvent(new window.MouseEvent("dblclick",{bubbles:true}));});
  await wait();
  assert.equal(button("Header & Footer").getAttribute("aria-selected"),"true");
  assert.equal(body().contentEditable==="false" || body().getAttribute("contenteditable")==="false",true);
  assert.equal(window.getComputedStyle(get(".body-host")).opacity,"0.4");
  await tool("Insert");
  await tool("2 columns 1 rows");
  const header=get('[data-part="header"]');
  assert.equal(header.querySelectorAll("td").length,2);
  assert.ok(button("Table Layout"));
  await tool("Table Layout");
  await tool("Insert Right");
  assert.equal(header.querySelectorAll("td").length,3);
  assert.equal(body().querySelector("table"),null);
  await tool("Header & Footer");
  await tool("Go to Footer");
  assert.ok(get('[data-part="footer"][data-active="true"]'));
  await tool("Close Header and Footer");
  assert.equal(button("Header & Footer"),null);
});
test("Layout arrangement and navigation include SVG shapes",async()=>{
  await start();
  await tool("Insert");await tool("Star");await tool("Rectangle");
  await tool("Layout");await tool("Selection Pane");
  assert.equal(host.querySelectorAll("aside button[title]").length,2);
  await tool("Group all shapes");await tool("Rotate");
  const shapes=Array.from(body().querySelectorAll("figure"),el=>JSON.parse(el.dataset.adShape));
  assert.ok(shapes[0].groupId && shapes[0].groupId===shapes[1].groupId);
  assert.deepEqual(shapes.map(s=>s.angle),[90,90]);
});
test("Insert spreadsheet reads the selected workbook sheet into editable cells",async()=>{
  await start();
  await tool("Insert");
  await tool("Excel Spreadsheet");
  const picker=get('dialog input[type="file"]');
  const file=new File([readFileSync("scripts/fixtures/recipients.xlsx")],"recipients.xlsx");
  Object.defineProperty(picker,"files",{value:[file]});
  await act(async()=>{picker.dispatchEvent(new window.Event("change",{bubbles:true}));});
  for(let n=0;n<40 && !get("dialog select");n++) await wait();
  const sheet=get("dialog select");
  assert.ok(sheet,get("dialog [role=alert]")?.textContent);
  assert.deepEqual(Array.from(sheet.options,o=>o.textContent),["Peserta","Cadangan"]);
  sheet.value="1";
  await act(async()=>{get("dialog form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));});
  await wait();
  assert.match(body().querySelector("table").textContent,/Dewi Anggraini/);
  assert.doesNotMatch(body().querySelector("table").textContent,/Ayu Lestari/);
});
