import {useState} from "react";
import {Spacing} from "./Spacing";
import {ListGallery} from "./ListGallery";
import type { Editor } from "@tiptap/react";
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, ArrowDownAZ, IndentDecrease, IndentIncrease,
  PaintBucket, Pilcrow, Square, ListChevronsUpDown } from "lucide-react";
import {alignPicture,selectedPicture} from "../../pictures";
import { paragraph, sortBlocks } from "../../formatting";
import { centimeters } from "../../tabStops";
import { Tool, Menu } from "./Controls";
import { Palette } from "./Palette";

export function Paragraph({ editor }: { editor: Editor }) {
  const [spacing,show]=useState(false);
  const { $from } = editor.state.selection;
  const picture=selectedPicture(editor);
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
    {spacing&&<Spacing editor={editor} close={()=>show(false)}/>}
    <div className="tool-row">
      <ListGallery editor={editor} indent={indent}/>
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
          disabled={!!picture && i===3} active={(picture?.node.attrs.align || attrs["text-align"] || "left") === align}
          onClick={() => picture?alignPicture(editor,align):paragraph(editor, { "text-align": align })}><Icon /></Tool>;
      })}
      <Menu label="Line & Paragraph Spacing" icon={<ListChevronsUpDown />}>
        {["1","1.15","1.5","2","2.5","3"].map(value =>
          <button type="button" key={value} onClick={() => paragraph(editor, { "line-height": value, lineRule:null })}>{value}</button>)}
        <button type="button" onClick={()=>show(true)}>Line Spacing Options...</button>
        {["before","after"].map(side => {
          const prop = side === "before" ? "margin-top" : "margin-bottom";
          const has = parseFloat(attrs[prop]??(side==="after"?"8":"0")) > 0;
          return <button type="button" key={side} onClick={() => paragraph(editor, { [prop]: has ? "0px" : "12pt" })}>
            {has ? "Remove" : "Add"} space {side} paragraph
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
