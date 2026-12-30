import type { Editor } from "@tiptap/react";
import { MousePointer2, Replace, Search } from "lucide-react";
import { Menu, Tool } from "./Controls";
import { useWorkspace } from "../../workspace";

export function Editing({ editor }: { editor: Editor }) {
  const {settings,update}=useWorkspace();
  return <div className="tool-stack">
    <div className="tool-row">
      <Tool label="Find" active={settings.pane==="find"} onClick={()=>update({pane:"find"})}><Search/></Tool>
      <Tool label="Replace" active={settings.pane==="replace"} onClick={()=>update({pane:"replace"})}><Replace/></Tool>
    </div>
    <Menu label="Select" icon={<><MousePointer2 />Select</>}>
      <button type="button" onClick={() => editor.chain().focus().selectAll().run()}>Select All</button>
      <button type="button" onClick={() => {
        const { $from } = editor.state.selection;
        editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() }).run();
      }}>Select Paragraph</button>
    </Menu>
  </div>;
}

