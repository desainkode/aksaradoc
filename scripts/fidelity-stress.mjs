import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fixtures } from "./fixtures/fidelity.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (["error", "warning"].includes(m.type())) errors.push(m.text()); });
  await page.route("https://invalid.example/**", route => {
    errors.push("Unexpected resource request");
    return route.abort();
  });
  await page.setContent('<div id="one" style="height:800px"></div><div id="two" style="height:800px"></div>');
  await page.addStyleTag({ path: "dist/browser/aksaradoc.css" });
  await page.addScriptTag({ path: "dist/browser/aksaradoc.global.js" });
  const metrics = await page.evaluate(async ({grid, image}) => {
    const start = performance.now();
    const mount = (id, props) => new Promise(resolve => {
      const instance = AksaraDoc.mount(document.getElementById(id), {
        ...props, onReady: () => resolve(instance),
      });
    });
    const [editor, viewer] = await Promise.all([
      mount("one", { template: { enabled: true }, initialContent: "<p>First</p>" }),
      mount("two", { readOnly: true, initialContent: "<p>Second</p>" }),
    ]);
    const mounted = performance.now();
    const raw = '<p onclick="alert(1)">Safe</p><img src="https://invalid.example/a"><svg onload="alert(1)"></svg>';
    editor.setHTML(raw);
    editor.insertHTML(raw);
    editor.getEditor().view.pasteHTML(raw);
    editor.setHeader(raw);
    for (const html of [editor.getHTML(), editor.getHeader()]) {
      if (/onclick|onload|invalid.example|<svg/.test(html)) throw Error("Unsafe HTML");
    }
    if (viewer.setHTML(raw) || viewer.getText() !== "Second") throw Error("Read only isolation");
    editor.setHeader("<p>Header {{name}}</p>");
    editor.setFooter("<p>Footer</p>");
    const input = "<p>Start</p>" + (grid + image).repeat(12) +
      "<p>" + "{{field}} ".repeat(300) + "</p><p>End</p>";
    const begin = performance.now();
    const issues = editor.analyzeHTML(input).issues;
    const parsed = performance.now();
    if (!editor.setHTML(input)) throw Error("Load failed");
    const loaded = performance.now();
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frames();
    const measured = performance.now();
    editor.setSelection({ from: 1, to: 1 });
    const edits = [];
    for (let i = 0; i < 20; ++i) {
      const t = performance.now();
      if (!editor.insertText("x")) throw Error("Input failed");
      edits.push(performance.now() - t);
    }
    const before = performance.now();
    const html = editor.getHTML();
    const serialized = performance.now();
    const print = await editor.getPrintHTML();
    const printed = performance.now();
    const output = new DOMParser().parseFromString(print,"text/html").body;
    const visibleTokens = (output.textContent.match(/{{field}}/g) || []).length;
    const tables = output.querySelectorAll("table").length;
    if ((html.match(/{{field}}/g) || []).length !== 300 ||
        visibleTokens !== 300 || !output.textContent.includes("End") || tables !== 12)
      throw Error("Missing printed content: "+JSON.stringify({visibleTokens,tables}));
    const pages = (print.match(/class="print-page"/g) || []).length;
    const heap = performance.memory?.usedJSHeapSize;
    if (viewer.getText() !== "Second") throw Error("Instance cross-talk");
    editor.unmount();
    viewer.unmount();
    return { mountBothMs: mounted-start, analyzeMs: parsed-begin, loadMs: loaded-parsed,
      twoFramesMs: measured-loaded, medianInsertMs: edits.sort((a,b)=>a-b)[10], serializeMs: serialized-before,
      printMs: printed-serialized, pages, heapEstimateBytes: heap, issues: issues.length };
  }, fixtures);
  console.log(metrics);
  assert.deepEqual(errors, []);
  mkdirSync("releases/fidelity", {recursive:true});
  writeFileSync("releases/fidelity/stress.json", JSON.stringify(metrics,null,2));
} finally {
  await browser.close();
}
