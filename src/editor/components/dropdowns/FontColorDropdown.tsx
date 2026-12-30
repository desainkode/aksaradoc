import { useState } from "react";
import { Baseline } from "lucide-react";
import type { Editor } from "@tiptap/react";
import { font } from "../../formatting";
import { Menu, Tool } from "./Controls";
import { Palette } from "./Palette";

export function FontColorDropdown({ editor }: { editor: Editor }) {
  const [last, setLast] = useState("#c00000");
  function apply(color: string | null) {
    if (color) setLast(color);
    font(editor, { color, "background-image": null, "background-clip": null, "-webkit-text-fill-color": null });
  }
  return <div className="split">
    <Tool label="Font Color" onClick={() => apply(last)}><Baseline style={{ borderBottom: "3px solid " + last }} /></Tool>
    <Menu label="Font Color options" wide>
      <button type="button" onClick={() => apply(null)}>Automatic</button>
      <Palette choose={apply} />
      <details><summary>Gradient</summary>
        {["#185abd, #8e24aa", "#b22222, #ed7d31", "#087f5b, #185abd"].map(pair =>
          <button key={pair} type="button" style={{ background: "linear-gradient(90deg," + pair + ")", color: "white" }}
            onClick={() => font(editor, { "background-image": "linear-gradient(90deg," + pair + ")",
              "background-clip": "text", "-webkit-text-fill-color": "transparent" })}>{pair}</button>)}
      </details>
    </Menu>
  </div>;
}
