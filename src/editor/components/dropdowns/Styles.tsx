import type { Editor } from "@tiptap/react";
import { clearFormat } from "../../formatting";
import { Menu, Tool } from "./Controls";

const names = ["Normal", "No Spacing", "Heading 1", "Heading 2", "Heading 3", "Heading 4", "Heading 5", "Heading 6"];
export function Styles({ editor }: { editor: Editor }) {
  const { parent } = editor.state.selection.$from;
  const current = parent.attrs.titleStyle ? -1 : parent.type.name === "heading" ? parent.attrs.level + 1
    : parent.attrs["line-height"] === "1" ? 1 : 0;
  function apply(index: number) {
    const chain = clearFormat(editor).updateAttributes("paragraph",{titleStyle:index===-1,"line-height":null,"margin-bottom":null});
    if (index === 1) chain.updateAttributes("paragraph", { "line-height": "1", "margin-bottom": "0px" });
    if (index >= 2) chain.setHeading({ level: (index - 1) as 1 | 2 | 3 | 4 | 5 | 6 });
    chain.run();
  }
  return <>
    <div className="style-gallery">
      {names.slice(0,4).map((name,i) => <Tool key={name} label={name} active={current === i} onClick={() => apply(i)}>
        <span>Aa</span>{name}
      </Tool>)}
      <Tool label="Title" active={current===-1} onClick={()=>apply(-1)}><span>Aa</span>Title</Tool>
    </div>
    <Menu label="More Styles">
      <button type="button" onClick={()=>apply(-1)}>Title</button>
      {names.map((name,i) => <button type="button" key={name} onClick={() => apply(i)}>{name}</button>)}
    </Menu>
  </>;
}

