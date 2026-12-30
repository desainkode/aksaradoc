import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import postcss from "postcss";
import {window,document,host,act,render,get,body,click,press} from "./editor-dom.mjs";

test("compiled CSS has no unscoped selectors or TipTap style injection",async()=>{
  for(const path of ["lib","browser"]) {
    const css=readFileSync("dist/"+path+"/aksaradoc.css","utf8");
    postcss.parse(css).walkRules(rule=>{
      if(rule.parent.name?.endsWith("keyframes")) return;
      for(const sel of rule.selectors) assert.ok(sel.includes(".aksaradoc-root"),sel);
    });
    assert.match(css,/--ad-accent:/);
    assert.match(css,/min-height:600px/);
  }
  await render({defaultContent:"<p>Awal</p>",className:"custom",style:{height:"85%"},documentTitle:"Surat"});
  assert.equal(get(".aksaradoc-root.custom").style.height,"85%");
  assert.equal(body().textContent,"Awal");
  assert.equal(get('[aria-label="Document name"]').value,"Surat");
  assert.equal(document.head.querySelectorAll("style").length,0);
  const outside=document.getElementById("host");
  const previous=window.getComputedStyle(outside).padding;
  const style=document.createElement("style");
  style.textContent=readFileSync("dist/lib/aksaradoc.css","utf8");
  document.head.append(style);
  assert.equal(window.getComputedStyle(outside).padding,previous);
  assert.equal(window.getComputedStyle(get(".aksaradoc-root")).minHeight,"600px");
  assert.equal(window.getComputedStyle(get(".aksara-title")).height,"36px");
  assert.equal(window.getComputedStyle(get('[role="tab"]')).height,"28px");
  assert.equal(window.getComputedStyle(get(".aksara-ribbon")).height,"96px");
});

test("external HTML and JSON sync without emitting changes, readOnly is reversible",async()=>{
  let saved;
  const events=[];
  const props={onChange:payload=>events.push(payload),onSave:payload=>saved=payload};
  await render({...props,value:"<p>Baru</p>",documentTitle:"Contoh",readOnly:true});
  assert.equal(body().textContent,"Baru");
  assert.equal(body().getAttribute("contenteditable"),"false");
  assert.ok(get('[aria-label="Document name"]').readOnly);
  assert.ok(get('[role="tabpanel"]').hasAttribute("inert"));
  await click(get('[aria-label="Save document"]'));
  assert.equal(saved.html,"<p>Baru</p>");
  assert.equal(saved.json.title,"Contoh");
  assert.equal(saved.json.content[0].content[0].text,"Baru");
  await render({...props,value:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"JSON"}]}]}});
  assert.equal(body().getAttribute("contenteditable"),"true");
  assert.equal(body().textContent,"JSON");
  assert.equal(events.length,0);
  await act(async()=>{
    body().querySelector("p").firstChild.nodeValue="Diketik";
    await new Promise(resolve=>setTimeout(resolve,20));
  });
  assert.equal(events.at(-1).json.content[0].content[0].text,"Diketik");
  assert.equal(events.at(-1).html,"<p>Diketik</p>");
});
test("title edit notifies the host and defaultContent only initializes once",async()=>{
  const titles=[];
  await render({defaultContent:"<p>Abaikan</p>",onTitleChange:t=>titles.push(t)});
  assert.equal(body().textContent,"Diketik");
  const input=get('[aria-label="Document name"]');
  await act(async()=>{
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set.call(input,"Judul baru");
    input.dispatchEvent(new window.Event("input",{bubbles:true}));
  });
  assert.deepEqual(titles,["Judul baru"]);
});
test("collapse, open, Escape, outside click, pin and Ctrl+F1 are local to one editor",async()=>{
  await render({},{});
  const panels=host.querySelectorAll(".aksara-ribbon-shell");
  const tab=get('[role="tab"][aria-label="Insert"]');
  const pin=get(".aksara-pin");
  assert.equal(panels[0].dataset.mode,"pinned");
  await click(pin);
  assert.ok(panels[0].hidden);
  await click(tab);
  assert.equal(panels[0].dataset.mode,"floating");
  assert.equal(window.getComputedStyle(panels[0]).position,"absolute");
  assert.equal(window.getComputedStyle(panels[0]).top,"64px");
  await press(tab,"Escape");
  assert.ok(panels[0].hidden);
  await click(tab);
  await click(document.querySelector("#host"));
  assert.ok(panels[0].hidden);
  await click(tab);
  await click(body());
  assert.ok(panels[0].hidden);
  await click(tab);
  await click(pin);
  assert.equal(panels[0].dataset.mode,"pinned");
  await press(body(),"F1");
  assert.ok(panels[0].hidden);
  assert.equal(panels[1].dataset.mode,"pinned");
  await press(body(),"F1");
  assert.equal(panels[0].dataset.mode,"pinned");
});
