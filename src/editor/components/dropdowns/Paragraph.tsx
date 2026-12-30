import type { Editor } from "@tiptap/react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDownAZ, IndentDecrease, IndentIncrease,
  List, ListOrdered, ListTree, PaintBucket, Pilcrow, Square, ListChevronsUpDown } from "lucide-react";
import { paragraph, sortBlocks } from "../../formatting";
import { centimeters } from "../../tabStops";
import { Tool, Menu } from "./Controls";
import { Palette } from "./Palette";

export function Paragraph({ editor }: { editor: Editor }) {
  const { $from } = editor.state.selection;
  const attrs = $from.parent.attrs;
  const run = () => editor.chain().focus();
  function indent(increase: boolean) {
    if (editor.isActive("listItem")) {
      if (increase) run().sinkListItem("listItem").run();
      else run().liftListItem("listItem").run();
    } else {
      const cm = centimeters(attrs["margin-left"]);
      const next = Math.max(0, Math.min(6, cm + (increase ? 0.5 : -0.5)));
      paragraph(editor, { "margin-left": next ? next + "cm" : null });
    }
  }
  return <div className="tool-stack">
    <div className="tool-row">
      <Tool label="Bullets" active={editor.isActive("bulletList")} onClick={() => run().toggleBulletList().run()}><List /></Tool>
      <Tool label="Numbering" active={editor.isActive("orderedList")} onClick={() => run().toggleOrderedList().run()}><ListOrdered /></Tool>
      <Menu label="Multilevel List" icon={<ListTree />}>
        {["decimal", "lower-alpha", "lower-roman"].map((style,i) =>
          <button type="button" key={style} onClick={() => {
            const chain = run();
            if (!editor.isActive("orderedList")) chain.toggleOrderedList();
            chain.updateAttributes("orderedList", { "list-style-type": style }).run();
          }}>{["1. 2. 3.", "a. b. c.", "i. ii. iii."][i]}</button>)}
        <button type="button" onClick={() => indent(true)}>Increase Level</button>
        <button type="button" onClick={() => indent(false)}>Decrease Level</button>
      </Menu>
      <Tool label="Decrease Indent" onClick={() => indent(false)}><IndentDecrease /></Tool>
      <Tool label="Increase Indent" onClick={() => indent(true)}><IndentIncrease /></Tool>
      <Menu label="Sort" icon={<ArrowDownAZ />}>
        <button type="button" onClick={() => sortBlocks(editor,false)}>A–Z</button>
        <button type="button" onClick={() => sortBlocks(editor,true)}>Z–A</button>
      </Menu>
      <Tool label="Show/Hide ¶" active={editor.view.dom.classList.contains("show-marks")} onClick={() => {
        editor.view.dom.classList.toggle("show-marks");
        editor.view.dispatch(editor.state.tr.setMeta("showMarks", true));
      }}><Pilcrow /></Tool>
    </div>
    <div className="tool-row">
      {[AlignLeft,AlignCenter,AlignRight,AlignJustify].map((Icon,i) => {
        const align = ["left","center","right","justify"][i];
        return <Tool key={align} label={["Align Left","Align Center","Align Right","Justify"][i]}
          active={(attrs["text-align"] || "left") === align}
          onClick={() => paragraph(editor, { "text-align": align })}><Icon /></Tool>;
      })}
      <Menu label="Line & Paragraph Spacing" icon={<ListChevronsUpDown />}>
        {["1","1.15","1.5","2","2.5","3"].map(value =>
          <button type="button" key={value} onClick={() => paragraph(editor, { "line-height": value })}>{value}</button>)}
        {["before","after"].map(side => {
          const prop = side === "before" ? "margin-top" : "margin-bottom";
          const has = parseFloat(attrs[prop]) > 0;
          return <button type="button" key={side} onClick={() => paragraph(editor, { [prop]: has ? "0px" : "12pt" })}>
            {has ? "Remove" : "Add"} space {side}
          </button>;
        })}
      </Menu>
      <Menu label="Shading" icon={<PaintBucket />} wide>
        <button type="button" onClick={() => paragraph(editor, { "background-color": null })}>No Color</button>
        <Palette light choose={color => paragraph(editor, { "background-color": color })} />
      </Menu>
      <Menu label="Borders" icon={<Square />}>
        {["All Borders","Bottom Border","No Border"].map((name,i) =>
          <button type="button" key={name} onClick={() => paragraph(editor, {
            border: i === 0 ? "1px solid #555" : null, "border-bottom": i === 1 ? "1px solid #555" : null,
          })}>{name}</button>)}
      </Menu>
    </div>
  </div>;
}
