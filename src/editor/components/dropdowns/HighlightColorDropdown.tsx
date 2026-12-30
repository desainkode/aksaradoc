import { useState } from "react";
import { Highlighter } from "lucide-react";
import type { Editor } from "@tiptap/react";
import { font } from "../../formatting";
import { Menu, Tool } from "./Controls";
import { Palette } from "./Palette";

export function HighlightColorDropdown({ editor }: { editor: Editor }) {
  const [last, setLast] = useState("#ffff00");
  const apply = (value: string | null) => font(editor, { "background-color": value });
  return <div className="split">
    <Tool label="Highlight Color" onClick={() => apply(last)}><Highlighter style={{ borderBottom: "3px solid " + last }} /></Tool>
    <Menu label="Highlight options" wide>
      <Palette light choose={color => { setLast(color); apply(color); }} />
      <button type="button" onClick={() => apply(null)}>No Color</button>
      <button type="button" onClick={() => {
        const { to } = editor.state.selection;
        editor.chain().focus().setTextSelection(to).setMark("fontStyle", { "background-color": null }).run();
      }}>Stop Highlighting</button>
    </Menu>
  </div>;
}
