import type { Editor } from "@tiptap/react";
import { Sparkles } from "lucide-react";
import { font, type Format } from "../../formatting";
import { Menu } from "./Controls";
import { Palette } from "./Palette";

const effects = {
  Shadow: ["none", "1px 2px 2px #777", "3px 3px 0 #b4c7e7", "-2px 2px 3px #888"],
  Reflection: ["unset", "below 0px linear-gradient(transparent 30%, #0005)", "below 2px linear-gradient(transparent, #0008)"],
  Glow: ["none", "0 0 5px #00b0f0", "0 0 6px #ed7d31", "0 0 7px #92d050"],
  "Number Styles": ["normal", "lining-nums", "oldstyle-nums", "tabular-nums", "proportional-nums"],
  Ligatures: ["normal", "none", "common-ligatures", "discretionary-ligatures", "historical-ligatures"],
  "Stylistic Sets": ["normal", '"ss01"', '"ss02"', '"ss03"', '"ss04"'],
};
const properties = { Shadow: "text-shadow", Reflection: "-webkit-box-reflect", Glow: "text-shadow",
  "Number Styles": "font-variant-numeric", Ligatures: "font-variant-ligatures", "Stylistic Sets": "font-feature-settings" };

export function TextEffectsDropdown({ editor }: { editor: Editor }) {
  const apply = (attrs: Format) => font(editor, attrs);
  return <Menu label="Text Effects & Typography" icon={<Sparkles />} wide>
    <div className="grid grid-cols-5">
      {["#203864", "#185abd", "#bc4b09", "#008060", "#7030a0"].flatMap(color =>
        ["1px 1px 1px #aaa", "0 0 5px " + color, "2px 2px 0 #aaa"].map((shadow, i) =>
          <button type="button" key={color + i} title={color + " effect " + (i + 1)}
            style={{ color, textShadow: shadow, fontSize: 22, fontWeight: 700 }}
            onClick={() => apply({ color, "text-shadow": shadow })}>A</button>))}
    </div>
    <details><summary>Outline</summary>
      <button type="button" onClick={() => apply({ "-webkit-text-stroke-width": null, "-webkit-text-stroke-color": null, outlinePattern: null })}>No Outline</button>
      <Palette more="More Outline Colors…" choose={color => apply({ "-webkit-text-stroke-color": color, "-webkit-text-stroke-width": "0.5px" })} />
      <details><summary>Weight</summary>
        {[0.25,0.5,1,1.5,2].map(n => <button key={n} type="button" onClick={() => apply({ "-webkit-text-stroke-width": n + "px" })}>{n} px</button>)}
      </details>
      <details><summary>Dashes</summary>
        {["Solid", "Dashed", "Dotted"].map(name => <button type="button" key={name}
          onClick={() => apply({
            outlinePattern: name === "Solid" ? null : name.toLowerCase(),
            "-webkit-text-stroke-width": editor.getAttributes("fontStyle")["-webkit-text-stroke-width"] || "1px",
          })}>{name}</button>)}
      </details>
    </details>
    {(Object.keys(effects) as (keyof typeof effects)[]).map(name =>
      <details key={name}><summary>{name}</summary>
        {effects[name].map((value,i) =>
          <button type="button" key={value} onClick={() => apply({ [properties[name]]: i ? value : null })}>
            {["Shadow","Reflection","Glow"].includes(name) ? (i ? name + " " + i : "None") : value}
          </button>)}
      </details>)}
  </Menu>;
}

