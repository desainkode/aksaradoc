import { pastePlain } from "../../formatting";
import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { ClipboardPaste, Copy, Scissors } from "lucide-react";
import { Menu, Tool } from "./Controls";
import { FormatPainterDropdown } from "./FormatPainterDropdown";

export function Clipboard({ editor }: { editor: Editor }) {
  const plain = pastePlain.getState(editor.state) ?? false;
  const [message, setMessage] = useState("");
  function copy(cut: boolean) {
    editor.view.focus();
    setMessage(document.execCommand(cut ? "cut" : "copy") ? "" : cut ? "Use Ctrl+X" : "Use Ctrl+C");
  }
  async function paste(asText: boolean) {
    setMessage("");
    try {
      if (!asText && navigator.clipboard.read) {
        const items = await navigator.clipboard.read();
        const item = items.find(i => i.types.includes("text/html"));
        if (item) {
          const html = await (await item.getType("text/html")).text();
          editor.view.focus();
          editor.view.pasteHTML(html);
          return;
        }
      }
      const text = await navigator.clipboard.readText();
      editor.view.focus();
      if (text) editor.view.pasteText(text);
    } catch {
      editor.view.focus();
      setMessage(asText ? "Use Ctrl+Shift+V" : "Use Ctrl+V");
    }
  }
  return <>
    <div className="split">
      <Tool label="Paste" onClick={() => paste(plain)}><ClipboardPaste /></Tool>
      <Menu label="Paste options">
        <h4>Paste Options</h4>
        <button type="button" onClick={() => paste(false)}>Keep Source Formatting</button>
        <button type="button" onClick={() => paste(true)}>Keep Text Only</button>
        <details><summary>Paste Special…</summary>
          <button type="button" onClick={() => paste(true)}>Unformatted Text</button>
          <button type="button" onClick={() => paste(false)}>HTML</button>
        </details>
        <details><summary>Set Default Paste…</summary>
          <label><input type="checkbox" checked={plain} onChange={e => editor.view.dispatch(editor.state.tr.setMeta(pastePlain, e.target.checked))} />Paste as plain text</label>
        </details>
      </Menu>
    </div>
    <div className="tool-stack">
      <Tool label="Cut" disabled={editor.state.selection.empty} onClick={() => copy(true)}><Scissors /></Tool>
      <Tool label="Copy" disabled={editor.state.selection.empty} onClick={() => copy(false)}><Copy /></Tool>
    </div>
    <FormatPainterDropdown editor={editor} />
    {message && <button role="status" type="button" onClick={() => setMessage("")}>{message}</button>}
  </>;
}

