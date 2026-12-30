import test from "node:test";
import assert from "node:assert/strict";
import {window,host,act,render,get,body,click,press} from "./editor-dom.mjs";

const wait=()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,55));});
window.HTMLElement.prototype.hidePopover=function(){};
window.HTMLElement.prototype.setPointerCapture=function(){};
window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
window.HTMLDialogElement.prototype.close=function(){this.open=false;};
const orig=window.HTMLElement.prototype.getBoundingClientRect;
window.HTMLElement.prototype.getBoundingClientRect=function(){
  if(this.tagName==="TD")return new window.DOMRect(96+this.cellIndex*180,96+this.parentElement.rowIndex*42,180,42);
  return orig.call(this);
};
const html="<table><tbody>"+[[3,5],[2,4],[1,8]].map(row=>"<tr>"+row.map(n=>"<td><p>"+n+"</p></td>").join("")+"</tr>").join("")+"</tbody></table><p>End</p>";
const label=n=>get('button[aria-label="'+n+'"]');
const tool=async n=>{
  const b=label(n)??Array.from(host.querySelectorAll(".table-tools button")).find(el=>el.textContent===n);
  assert.ok(b,n);assert.ok(!b.disabled,n+" is disabled");
  await click(b);await wait();
};
async function start(tab="Table Layout"){
  await render();
  await render({defaultContent:html});await wait();
  await tool(tab);
}
async function apply(){
  await act(async()=>{get("dialog form").dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));});
  await wait();
}
test("contextual styles, shading, borders and gridlines",async()=>{
  await start("Table Design");
  await tool("Quick Style 1");
  assert.equal(get("td").closest("table").dataset.theme,"#185abd");
  await click(get(".table-options input"));
  assert.equal(get("td").closest("table").dataset.options,"grid rows");
  await tool("#ff0000");
  assert.equal(get("td").dataset.fill,"#ff0000");
  await tool("All Borders");
  assert.ok(get("td").dataset.edgeright);
  await tool("View Gridlines");
  assert.equal(get(".aksara-shell").dataset.tableGrid,"true");
});
test("select, merge, split, insert and delete",async()=>{
  await start();
  await tool("Select Row");
  await tool("Merge Cells");
  assert.equal(get("td").colSpan,2);
  await tool("Split Cells");await apply();
  assert.equal(body().querySelectorAll("td").length,6);
  await tool("Insert Right");await tool("Insert Below");
  assert.equal(body().querySelectorAll("td").length,12);
  await tool("Delete Rows");
  await tool("Delete Columns");
  assert.equal(body().querySelectorAll("td").length,6);
  await tool("Delete Table");
  assert.equal(body().querySelector("table"),null);
  assert.equal(label("Table Layout"),null);
});
test("formula, alignment, sort, AutoFit and text conversion",async()=>{
  await start();
  await tool("Formula");
  get("select[name=range]").value="RIGHT";
  await apply();
  assert.equal(get("td").textContent,"5");
  await tool("Align bottom right");
  assert.equal(get("td").style.verticalAlign,"bottom",body().innerHTML);
  await tool("AutoFit Contents");
  assert.equal(body().querySelector("table").getAttribute("fit"),"contents");
  await tool("Sort");await apply();
  assert.equal(get("td").textContent,"1");
  await tool("Convert to Text");await apply();
  assert.equal(body().querySelector("table"),null);
  assert.equal(body().querySelector("p").textContent,"1\t8");
});
test("canvas resize and split a single cell",async()=>{
  await start();
  assert.ok(get(".table-move"));
  const grip=get(".table-resize");
  await act(async()=>{
    grip.dispatchEvent(new window.MouseEvent("pointerdown",{bubbles:true}));
    grip.onpointerup({clientX:40,clientY:30});
  });
  await wait();
  assert.equal(get("td").dataset.colwidth,"200");
  assert.equal(get("td").parentElement.style.height,"52px");
  await tool("Split Cells");await apply();
  assert.equal(body().querySelectorAll("td").length,7);
  assert.equal(body().querySelectorAll("tr")[1].firstChild.colSpan,2);
  await render({readOnly:true});
  await wait();
  assert.equal(get(".table-move"),null);
});
test("draw, erase and paint borders on the active table",async()=>{
  await start();
  const paint=async(x,y)=>{
    const target=get(".table-paint");
    assert.ok(target);
    target.getBoundingClientRect=()=>new window.DOMRect(0,0,180,42);
    await act(async()=>{
      target.dispatchEvent(new window.MouseEvent("pointerdown",{clientX:x,clientY:y,bubbles:true}));
      target.onpointerup({clientX:x,clientY:y+20});
    });
    await wait();
  };
  await tool("Draw Table");
  await paint(90,1);
  assert.equal(body().querySelectorAll("td").length,7);
  await tool("Eraser");
  await paint(179,15);
  assert.equal(body().querySelectorAll("td").length,6);
  await tool("Table Design");
  await tool("Border Painter");
  await paint(70,1);
  assert.ok(get("td").dataset.edgetop);
  await press(body(),"Escape");
  assert.equal(get(".table-paint"),null);
});
