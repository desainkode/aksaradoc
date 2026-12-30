import type { Editor } from "@tiptap/react";
import { Underline } from "lucide-react";
import { Menu, Tool } from "./Controls";
import { Palette } from "./Palette";

const styles = { Single: "solid", Double: "double", Thick: "solid", Dotted: "dotted", Dashed: "dashed",
  "Dash-dot": "dashed", Wavy: "wavy" };

export function UnderlineDropdown({ editor }: { editor: Editor }) {
  const apply = (attrs: Record<string, string | boolean>) => editor.chain().focus().setMark("underline", attrs).run();
  return <div className="split">
    <Tool label="Underline" active={editor.isActive("underline")} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline /></Tool>
    <Menu label="Underline options" wide>
      {Object.entries(styles).map(([name, style]) => <button key={name} type="button"
        style={{ textDecorationLine: "underline", textDecorationStyle: style as React.CSSProperties["textDecorationStyle"],
          textDecorationThickness: name === "Thick" ? "3px" : "1px" }}
        onClick={() => apply({ "text-decoration-style": style, dashDot: name === "Dash-dot",
          "text-decoration-thickness": name === "Thick" ? "3px" : "auto" })}>{name}</button>)}
      <button type="button" onClick={() => editor.chain().focus().unsetUnderline().run()}>None</button>
      <details><summary>More Underlines…</summary>
        {[1,2,3,4].map(px => <button key={px} type="button" onClick={() => apply({ "text-underline-offset": px + "px" })}>Offset {px} px</button>)}
      </details>
      <details><summary>Underline Color</summary><Palette choose={color => apply({ "text-decoration-color": color })} /></details>
    </Menu>
  </div>;
}

