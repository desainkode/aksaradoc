import { StrictMode, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Node, Extension } from "@tiptap/core";
import { AksaraDoc, type AksaraDocRef } from "../../src/library";

const stamp = Node.create({
  name: "stamp",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  parseHTML: () => [{ tag: "div[data-stamp]", priority: 200 }],
  renderHTML: () => ["div", { "data-stamp": "true" }, "✓ Verified"],
  addNodeView: () => () => {
    const dom = document.createElement("div");
    dom.textContent = "✓ Verified";
    return { dom };
  },
});
const shortcut = Extension.create({
  name: "dateShortcut",
  addKeyboardShortcuts() {
    return {
      "Mod-Shift-d": () =>
        this.editor.commands.insertContent(new Date().toLocaleDateString()),
    };
  },
});
const html =
  '<div data-block="logo"><p><strong>AksaraDoc</strong></p></div><h1>Example</h1><p>Hello {{name}}</p><div data-stamp="true"></div>';

function Example() {
  const ref = useRef<AksaraDocRef>(null);
  const [value, setValue] = useState(html);
  const [viewer, toggle] = useState(false);
  const [error, message] = useState("");
  const [saved, store] = useState<ReturnType<AksaraDocRef["getDocument"]>>();
  async function download() {
    try {
      const output = await ref.current!.getPrintHTML();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([output], { type: "text/html" }));
      a.download = "print.html";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) {
      message(String(e));
    }
  }
  return (
    <div style={{ display: "flex", fontFamily: "system-ui" }}>
      <aside style={{ width: 155, padding: 12 }}>
        <h3>Tools</h3>
        <button onClick={() => ref.current?.insertPlaceholder("name")}>
          Insert name
        </button>
        <button onClick={() => ref.current?.undo()}>Undo</button>
        <button onClick={() => ref.current?.setHeader("<p>{{name}}</p>")}>
          Set header
        </button>
        <button onClick={() => ref.current?.setFooter("<p>Summary</p>")}>
          Set footer
        </button>
        <button onClick={() => store(ref.current?.getDocument())}>
          Snapshot
        </button>
        <button
          disabled={!saved}
          onClick={() => saved && ref.current?.setDocument(saved)}
        >
          Restore
        </button>
        <button onClick={download}>Print HTML</button>
        <label>
          <input
            type="checkbox"
            checked={viewer}
            onChange={(e) => toggle(e.target.checked)}
          />
          Read only
        </label>
        <p role="status">{error}</p>
      </aside>
      <main style={{ flex: 1, minWidth: 0 }}>
        <AksaraDoc
          ref={ref}
          value={value}
          onChange={(v) => setValue(v.html)}
          height="100dvh"
          readOnly={viewer}
          extensions={[stamp, shortcut]}
          allowedAttributes={{ div: ["data-stamp"] }}
          protectedContent={[{ id: "logo", copyable: true }]}
          features={{ sourceCode: true, placeholders: true }}
          template={{
            enabled: true,
            variables: [{ name: "name", label: "Name" }],
          }}
          onError={(e) => message(e.message)}
          ribbon={{
            customTabs: [
              {
                id: "more",
                label: "Fields",
                groups: [
                  {
                    id: "person",
                    label: "Fields",
                    commands: [
                      {
                        id: "name",
                        label: "Name",
                        onClick: ({ editor }) =>
                          editor.insertPlaceholder("name"),
                      },
                    ],
                  },
                ],
              },
            ],
          }}
        />
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Example />
  </StrictMode>,
);
