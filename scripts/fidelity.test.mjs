import test from "node:test";
import assert from "node:assert/strict";
import { Node as Extension } from "@tiptap/core";
import { render, act, host, document } from "./editor-dom.mjs";
import { fixtures } from "./fixtures/fidelity.mjs";
const options = {
  template: { enabled: true },
  allowedAttributes: { p: ["data-section"] },
};
const ref = { current: null };
let sequence = 0;
async function start(extra = {}) {
  await render({ key: String(++sequence), ref, ...options, ...extra });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 25));
  });
  assert.ok(ref.current?.isReady());
  return ref.current;
}
const fragment = (html) => {
  const t = document.createElement("template");
  t.innerHTML = html;
  return t.content;
};
test("picture shape and projection retain an embedded base across HTML and JSON",async()=>{
  const api=await start();
  const base=fragment(fixtures.image).querySelector("img").getAttribute("src");
  const html=fixtures.image.replace("<img",'<img data-ad-crop="Star" data-ad-projection="Perspective Left" data-ad-base="'+base+'"');
  await act(async()=>{
    assert.ok(api.setHTML(html));
    const json=api.getJSON();
    api.clearContent();
    assert.ok(api.setJSON(json));
    assert.ok(api.setHTML(api.getHTML()));
    const img=fragment(api.getHTML()).querySelector("img");
    assert.equal(img.dataset.adBase,base);
    assert.equal(img.dataset.adCrop,"Star");
    assert.equal(img.dataset.adProjection,"Perspective Left");
    api.clearContent();
    api.setHTML(html.replace(base,"https://example.invalid/base.png"));
    assert.doesNotMatch(api.getHTML(),/data-ad-base/);
  });
});

test("format, structure and tokens survive repeated HTML and JSON loads", async (t) => {
  const api = await start();
  for (const [name, html] of Object.entries(fixtures))
    await t.test(name, async () => {
      await act(async () => {
        assert.ok(api.setHTML(html));
        const first = api.getHTML();
        const before = fragment(html),
          after = fragment(first);
        for (const tag of [
          "div[data-break]",
          "td",
          "th",
          "tr",
          "table",
          "col",
          "caption",
          "thead",
          "tfoot",
          "li",
          "hr",
          "br",
          "img",
        ]) {
          assert.equal(
            after.querySelectorAll(tag).length,
            before.querySelectorAll(tag).length,
            tag + " " + first,
          );
        }
        // Compare the first import to its source as well as to subsequent saves.
        // Text nodes between rows are foster-parented by HTML parsers, so the
        // ordering of their section markers is also checked on raw HTML below.
        assert.equal(after.textContent,before.textContent,name+" changed visible text");
        assert.deepEqual(first.match(/{{[^}]+}}/g), html.match(/{{[^}]+}}/g));
        for (const el of before.querySelectorAll(
          "[style],[data-break],[data-variable],[data-block],[data-section],[data-reference],th,td,ol",
        )) {
          const tag = el.localName,
            index = [...before.querySelectorAll(tag)].indexOf(el),
            actual = after.querySelectorAll(tag)[index];
          assert.ok(actual, first);
          for (const a of el.attributes)
            if (a.name !== "style")
              assert.equal(actual.getAttribute(a.name), a.value, first);
          for (const k of Array.from(el.style))
            assert.equal(
              actual.style.getPropertyValue(k),
              el.style.getPropertyValue(k),
              k + " " + first,
            );
        }
        for (let i = 0; i < 10; i++) {
          assert.ok(api.setHTML(api.getHTML()));
          assert.equal(api.getHTML(), first);
        }
        const json = api.getJSON();
        assert.ok(api.clearContent());
        assert.ok(api.setJSON(json));
        assert.deepEqual(api.getJSON(), json);
        assert.equal(api.getHTML(), first);
      });
    });
});
test("permissions, unsafe HTML, JSON and strict imports", async () => {
  const api = await start({ protectedContent: [{ id: "lock" }] });
  await act(async () => {
    assert.ok(
      api.setHTML(
        '<p onclick="x()" style="position:fixed;color:red">Safe<script>alert(1)</script></p><img src="https://example.org/x">',
      ),
    );
    assert.doesNotMatch(api.getHTML(), /script|position|onclick|https:/);
    assert.ok(api.getCompatibilityReport().issues.length >= 3);
    assert.equal(api.setHTML("<bad>X</bad>", { mode: "strict" }), false);
    assert.equal(
      api.setJSON({
        type: "doc",
        content: [{ type: "picture", attrs: { src: "javascript:test" } }],
      }),
      false,
    );
    assert.ok(api.setHTML(fixtures.locked));
    assert.equal(api.clearContent(), false);
    api.selectAll();
    api.insertText("X");
    assert.match(api.getHTML(), /Fixed/);
  });
});
test("custom extension, alternative delimiters, external selection and undo", async () => {
  const custom = Extension.create({
    name: "slotTest",
    group: "block",
    atom: true,
    parseHTML: () => [{ tag: "slot-test" }],
    renderHTML: () => ["slot-test"],
  });
  const api = await start({
    initialContent: "<p>Ab</p><slot-test></slot-test>",
    extensions: [custom],
    allowedAttributes: { "slot-test": [] },
    template: { enabled: true, delimiters: ["[[", "]]"] },
  });
  await act(async () => {
    assert.match(api.getHTML(), /slot-test/);
    api.setSelection({ from: 2, to: 2 });
    api.saveSelection();
    api.blur();
    api.restoreSelection();
    assert.ok(api.insertPlaceholder("test"));
    assert.match(api.getHTML(), /A\[\[test\]\]b/);
    assert.ok(api.undo());
    assert.ok(api.redo());
    assert.ok(api.isDirty());
    api.markAsSaved();
    assert.ok(!api.isDirty());
  });
});
test("saved document, header/footer and layout", async () => {
  const api = await start({ initialContent: fixtures.bands });
  await act(async () => {
    api.setHeader("<p>{{name}}</p>");
    api.setFooter("<p>End</p>");
    api.setPageSize("A5");
  });
  const saved = api.getDocument();
  await act(async () => {
    assert.ok(api.setDocument(saved));
  });
  assert.equal(ref.current.getHeader(), "<p>{{name}}</p>");
  assert.match(ref.current.getFooter(), /End/);
  assert.equal(ref.current.getPageSize().paper, "A5");
});
test("opaque fallback, paste, token typing and safe snapshot restoration", async () => {
  const api = await start({ protectedContent: [{ id: "lock" }] });
  await act(async () => {
    assert.equal(api.setHTML("<p><unavailable></unavailable></p>"), true);
    assert.match(api.getHTML(), /data-ad-opaque="unavailable"/);
    api.setHTML("<p>Start </p>");
    api.setSelection({ from: 6, to: 6 });
    api.insertText("{{field}}");
    assert.match(JSON.stringify(api.getJSON()), /"type":"placeholder"/);
    api
      .getEditor()
      .view.pasteHTML(
        '<p onclick="bad()">Safe<img src="https://example.org/test"></p>',
        new document.defaultView.Event("paste"),
      );
    assert.match(api.getHTML(), /Safe/);
    assert.doesNotMatch(api.getHTML(), /onclick|example.org/);
    assert.ok(api.setHTML(fixtures.locked));
    const doc = api.getDocument();
    assert.equal(
      api.setDocument({ ...doc, content: doc.content.slice(1) }),
      false,
    );
    assert.ok(api.setDocument(doc));
  });
  assert.match(ref.current.getHTML(), /Fixed/);
});
test("read-only and disabled feature", async () => {
  const api = await start({ readOnly: true, features: { fileMenu: false } });
  assert.equal(api.insertText("x"), false);
  assert.equal(api.setHTML("<p>X</p>"), false);
  assert.equal(host.querySelector("[role=tab][aria-label=File]"), null);
});
test("edits preserve unrelated formatting, attributes, table and header", async () => {
  const api = await start({
    initialContent: fixtures.format + fixtures.grid + fixtures.attributes,
  });
  await act(async () => {
    api.setHeader("<p>Header {{id}}</p>");
    const table = fragment(api.getHTML()).querySelector("table").outerHTML;
    api.setSelection({ from: 1, to: 6 });
    assert.equal(api.getSelectedText(), "Alpha");
    assert.ok(api.insertText("New"));
    api.executeCommand("updateAttributes", "paragraph", {
      "text-align": "center",
    });
    const result = fragment(api.getHTML());
    assert.equal(result.querySelector("p").style.fontSize, "11pt");
    assert.equal(result.querySelector("p").style.textAlign, "center");
    assert.equal(result.querySelector("table").outerHTML, table);
    assert.equal(result.querySelector("[data-section]").dataset.section, "s");
    assert.match(api.getHeader(), /{{id}}/);
  });
});
test("controlled values, command state, layout and subscriptions", async () => {
  const events = [];
  const props = {
    ...options,
    ref,
    value: "<p>A</p>",
    onDocumentChange: (d) => events.push(d.title),
  };
  await render(props);
  const api = ref.current;
  let calls = 0;
  const off = api.subscribe(() => calls++);
  await act(async () => {
    assert.equal(api.getCharacterCount(), 1);
    api.setSelection({ from: 2, to: 2 });
    assert.ok(api.insertHTML("<strong>B</strong>"));
    assert.equal(api.getText(), "AB");
    assert.ok(api.canUndo());
    api.setOrientation("landscape");
  });
  assert.ok(events.length && calls);
  off();
  const count = calls;
  await render({ ...props, value: api.getHTML() });
  assert.equal(api.getSelection().from, 3);
  assert.equal(api.getOrientation(), "landscape");
  await render({ ...props, value: "<p>Changed</p>" });
  assert.equal(api.getText(), "Changed");
  assert.equal(calls, count);
  await act(async () => {
    api.setEditable(false);
  });
  assert.equal(api.isEditable(), false);
  await render();
  assert.equal(api.isReady(), false);
  assert.throws(() => api.getHTML(), /mounted/);
});
test("blocked resources and JSON are rejected before replacement", async () => {
  const api = await start({
    initialContent: "<p>Original</p>",
    resources: { maxColumns: 2, maxDepth: 16 },
  });
  await act(async () => {
    assert.equal(api.setHTML(fixtures.grid), false);
    assert.equal(
      api.setJSON({
        type: "doc",
        content: [
          {
            type: "paragraph",
            attrs: { extraAttrs: JSON.stringify([["onclick", "bad", "p"]]) },
          },
        ],
      }),
      false,
    );
    assert.equal(
      api.setJSON({
        type: "doc",
        content: [
          {
            type: "paragraph",
            attrs: { extraStyle: "background-image:url(https://example.org)" },
          },
        ],
      }),
      false,
    );
    assert.equal(
      api.setFooter('<p>OK</p><iframe src="https://example.org"></iframe>'),
      true,
    );
    assert.equal(api.getFooter(), "<p>OK</p>");
    assert.equal(api.getText(), "Original");
    assert.equal(
      api.setHTML("<script>bad()</script><p>OK</p>", { mode: "strict" }),
      false,
    );
    assert.equal(api.getText(), "Original");
  });
});
test("whole-document replacements cannot relocate a nested non-movable block", async()=>{
  const html='<blockquote><div data-block="lock"><p>Fixed</p></div><p>End</p></blockquote>';
  const api=await start({initialContent:html,protectedContent:[{id:"lock",editable:true,movable:false}]});
  await act(async()=>{
    const original=api.getHTML();
    assert.match(original,/data-block="lock"/);
    assert.equal(api.setHTML('<blockquote><p>End</p><div data-block="lock"><p>Fixed</p></div></blockquote>'),false);
    assert.equal(api.getHTML(),original);
    assert.ok(api.setHTML(html.replace("Fixed","Changed")));
  });
});
test("source reports crossed tags at the original line and column without modifying content",async()=>{
  const api=await start({initialContent:"<p>Original</p>"});
  const source='<div title="a > b">\n<strong><em>X</strong></em></div>';
  const issue=api.analyzeHTML(source).issues.find(i=>i.code==="malformed_html");
  assert.equal(issue?.location,"2:14");
  assert.equal(api.setHTML(source,{mode:"strict"}),false);
  assert.equal(api.getHTML(),"<p>Original</p>");
  assert.ok(!api.analyzeHTML('<div title="a > b"><!-- <em> --><strong>OK</strong></div>').issues.some(i=>i.code==="malformed_html"));
});
test("picture selection, alignment, resize and formatting survive HTML and undo",async()=>{
  const api=await start({initialContent:fixtures.image+"<p>Caption</p>"});
  const ed=api.getEditor();
  const tool=name=>host.querySelector('button[aria-label="'+name+'"]');
  const use=async name=>{assert.ok(tool(name),name);await act(async()=>tool(name).click())};
  await act(async()=>ed.commands.setNodeSelection(0));
  assert.equal(tool("Picture Format").getAttribute("aria-selected"),"true");
  await use("Picture Left");
  assert.equal(ed.state.selection.node.attrs.align,"left");
  await use("Home");
  await use("Align Right");
  assert.equal(ed.state.selection.node.attrs.align,"right");
  await act(async()=>api.undo());
  assert.equal(ed.state.selection.node.attrs.align,"left");
  await use("Picture Format");
  await use("Double frame");
  await use("Rotate Right 90°");
  const range=host.querySelector('input[aria-label="Picture width percent"]');
  await act(async()=>{
    Object.getOwnPropertyDescriptor(document.defaultView.HTMLInputElement.prototype,"value").set.call(range,"42");
    range.dispatchEvent(new document.defaultView.Event("input",{bubbles:true}));
  });
  const html=api.getHTML();
  assert.match(html,/width:\s*42%/);
  assert.match(html,/rotate\(90deg\)/);
  assert.match(html,/double/);
  await act(async()=>{api.clearContent();api.setHTML(html)});
  assert.equal(ed.state.doc.firstChild.attrs.align,"left");
  assert.equal(Number(ed.state.doc.firstChild.attrs.width),42);
  assert.equal(ed.state.doc.lastChild.textContent,"Caption");
  assert.equal(tool("Picture Format"),null);
});
