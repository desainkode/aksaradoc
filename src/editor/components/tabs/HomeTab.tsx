import { type Editor, useEditorState } from "@tiptap/react";
import { Bold, Italic, Strikethrough, Undo2, Redo2, Eraser, Subscript, Superscript } from "lucide-react";
import { clearFormat, font } from "../../formatting";
import { RibbonGroup } from "../RibbonGroup";
import { Tool } from "../dropdowns/Controls";
import { Clipboard } from "../dropdowns/Clipboard";
import { FontFamilyDropdown } from "../dropdowns/FontFamilyDropdown";
import { FontSizeDropdown } from "../dropdowns/FontSizeDropdown";
import { ChangeCaseDropdown } from "../dropdowns/ChangeCaseDropdown";
import { UnderlineDropdown } from "../dropdowns/UnderlineDropdown";
import { HighlightColorDropdown } from "../dropdowns/HighlightColorDropdown";
import { FontColorDropdown } from "../dropdowns/FontColorDropdown";
import { TextEffectsDropdown } from "../dropdowns/TextEffectsDropdown";
import { Paragraph } from "../dropdowns/Paragraph";
import { Styles } from "../dropdowns/Styles";
import { Editing } from "../dropdowns/Editing";
import { SpellCheck } from "lucide-react";
import { useWorkspace } from "../../workspace";
import { proofKey } from "../../spelling";

export function HomeTab({ editor }: { editor: Editor }) {
  const {settings,update}=useWorkspace();
  useEditorState({ editor, selector: state => state.transactionNumber });
  const attrs = editor.getAttributes("fontStyle");
  const fontSize = attrs["font-size"] || "";
  const points = parseFloat(fontSize) * (fontSize.endsWith("px") ? 0.75 : 1);
  const run = () => editor.chain().focus();
  return <div className="aksara-home">
    <RibbonGroup label="History">
      <div className="tool-stack">
        <Tool label="Undo" disabled={!editor.can().undo()} onClick={() => run().undo().run()}><Undo2 /></Tool>
        <Tool label="Redo" disabled={!editor.can().redo()} onClick={() => run().redo().run()}><Redo2 /></Tool>
      </div>
    </RibbonGroup>
    <RibbonGroup label="Clipboard"><Clipboard editor={editor} /></RibbonGroup>
    <RibbonGroup label="Font">
      <div className="tool-stack">
        <div className="tool-row">
          <FontFamilyDropdown value={attrs["font-family"] || "Calibri"} choose={name => font(editor, { "font-family": name })} />
          <FontSizeDropdown value={Math.max(8, Math.min(72, Math.round(points) || 12))} choose={size => font(editor, { "font-size": size + "pt" })} />
          <ChangeCaseDropdown editor={editor} />
          <Tool label="Clear formatting" onClick={() => clearFormat(editor).run()}><Eraser /></Tool>
        </div>
        <div className="tool-row">
          <Tool label="Bold" active={editor.isActive("bold")} onClick={() => run().toggleBold().run()}><Bold /></Tool>
          <Tool label="Italic" active={editor.isActive("italic")} onClick={() => run().toggleItalic().run()}><Italic /></Tool>
          <UnderlineDropdown editor={editor} />
          <Tool label="Strikethrough" active={editor.isActive("strike")} onClick={() => run().toggleStrike().run()}><Strikethrough /></Tool>
          <Tool label="Subscript" active={editor.isActive("sub")} onClick={() => run().toggleMark("sub").run()}><Subscript /></Tool>
          <Tool label="Superscript" active={editor.isActive("sup")} onClick={() => run().toggleMark("sup").run()}><Superscript /></Tool>
          <TextEffectsDropdown editor={editor} />
          <HighlightColorDropdown editor={editor} />
          <FontColorDropdown editor={editor} />
        </div>
      </div>
    </RibbonGroup>
    <RibbonGroup label="Paragraph"><Paragraph editor={editor} /></RibbonGroup>
    <RibbonGroup label="Styles"><Styles editor={editor} /></RibbonGroup>
    <RibbonGroup label="Editing"><Editing editor={editor} /></RibbonGroup>
    <RibbonGroup label="Ejaan">
      <Tool label="Periksa ejaan" active={settings.pane==="spelling"} disabled={!proofKey.getState(editor.state)}
        onClick={()=>update({pane:settings.pane==="spelling"?"":"spelling"})}><SpellCheck/></Tool>
    </RibbonGroup>
  </div>;
}

