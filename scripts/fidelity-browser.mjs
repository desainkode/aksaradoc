import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fixtures } from "./fixtures/fidelity.mjs";
const { chromium,firefox,webkit } = createRequire(import.meta.url)("playwright");
const dir = process.env.FIDELITY_DIR || "releases/fidelity";
mkdirSync(dir, { recursive: true });
const channel=process.env.BROWSER_CHANNEL||"chrome";
const browser=await (channel==="firefox"?firefox.launch():channel==="webkit"?webkit.launch():chromium.launch({channel}));
console.log(channel,browser.version());
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type())) errors.push(msg.text());
  });
  await page.setContent('<!doctype html><div id="editor" style="height:850px"></div>');
  await page.addStyleTag({ path: "dist/browser/aksaradoc.css" });
  await page.addScriptTag({ path: "dist/browser/aksaradoc.global.js" });
  const original = fixtures.format + fixtures.grid;
  await page.evaluate((content) => {
    window.api = AksaraDoc.mount(document.querySelector("#editor"), {
      initialContent: content,
      template: { enabled: true },
      features: { sourceCode: true },
      ribbon: {
        customTabs: [
          {
            id: "tools",
            label: "Extra",
            groups: [
              {
                id: "test",
                label: "Custom",
                commands: [
                  {
                    id: "test",
                    label: "Test",
                    onClick: ({ editor }) => editor.insertPlaceholder("user"),
                  },
                ],
              },
            ],
          },
        ],
      },
    });
  }, original);
  await page.waitForFunction(() => api.isReady());
  const round = await page.evaluate(() => api.getHTML());
  assert.match(round, /30%/);
  assert.match(round, /11pt/);
  assert.match(round, /{{name}}/);
  const native = await page.evaluate(() => api.getPrintHTML());
  const print = await browser.newPage({
    viewport: { width: 1280, height: 1200 },
    deviceScaleFactor: 1,
  });
  const metrics = {};
  for (const [name, content] of Object.entries({
    original,
    round,
    native: null,
  })) {
    await print.setContent(native);
    if (content)
      await print
        .locator(".print-column")
        .first()
        .evaluate((e, html) => (e.innerHTML = html), content);
    await print.evaluate(() => document.fonts.ready);
    const paper = print.locator(".print-page");
    assert.equal(await paper.count(), 1);
    metrics[name] = await paper.evaluate((el) => {
      const pos = el.getBoundingClientRect();
      return Array.from(
        el.querySelectorAll(".print-column > p,table,td"),
        (n) => {
          const r = n.getBoundingClientRect();
          return [r.x - pos.x, r.y - pos.y, r.width, r.height];
        },
      );
    });
    await paper.screenshot({ path: dir + "/" + name + ".png" });
    if(browser.browserType()===chromium) await print.pdf({
      path: dir + "/" + name + ".pdf",
      preferCSSPageSize: true,
      printBackground: true,
    });
  }
  writeFileSync(dir + "/geometry.json", JSON.stringify(metrics, null, 2));
  console.log("Geometry", JSON.stringify(metrics));
  await page.getByText("HTML source", { exact: true }).click();
  const textarea = page.locator("dialog textarea");
  await textarea.fill("<div><strong>X</div></strong>");
  await page.getByRole("button", {name:"Apply",exact:true}).click();
  await page.getByText("Invalid source (1:15)",{exact:true}).waitFor({timeout:5000});
  assert.equal(await page.evaluate(()=>api.getHTML()),round);
  await page.getByRole("button",{name:"Restore",exact:true}).click();
  assert.equal(await textarea.inputValue(),round);
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await page.getByText("HTML source", { exact: true }).click();
  await textarea.fill("<p>Changed {{name}}</p>");
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  assert.equal(
    await page.evaluate(() => api.getHTML()),
    "<p>Changed {{name}}</p>",
  );
  await page.getByText("Extra", { exact: true }).click();
  await page.getByText("Test", { exact: true }).click();
  assert.match(await page.evaluate(() => api.getHTML()), /{{user}}/);
  const timings = await page.evaluate(async () => {
    const result = [];
    for (const count of [1, 10, 50, 100]) {
      const input = Array.from(
        { length: count },
        (_, i) => "<p>Page " + (i + 1) + " {{a}} {{b}} {{c}}</p>",
      ).join('<div data-break="Page" kind="Page"></div>');
      const t = performance.now();
      if (!api.setHTML(input, { addToHistory: false }))
        throw Error("load failed");
      const u = performance.now();
      api.getHTML();
      const v = performance.now();
      const output = await api.getPrintHTML();
      const w = performance.now();
      const pages = (output.match(/class="print-page"/g) || []).length;
      if (count !== pages) throw Error("page count " + count + " vs " + pages);
      result.push({ pages, load: u - t, serialize: v - u, print: w - v });
    }
    return result;
  });
  console.log(timings);
  writeFileSync(dir + "/timings.json", JSON.stringify(timings, null, 2));
  assert.equal(
    await page.evaluate(() => {
      api.unmount();
      return api.isReady();
    }),
    false,
  );
  assert.deepEqual(errors, []);
  for (const boxes of Object.values(metrics))
    for (const [i, box] of boxes.entries())
      for (const [j, n] of box.entries())
        assert.ok(
          Math.abs(n - metrics.original[i][j]) <= 1,
          "geometry exceeds 1 CSS px",
        );
} finally {
  await browser.close();
}
