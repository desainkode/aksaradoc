import type { Editor } from "@tiptap/react";
import { changeCase } from "../../formatting";
import { Menu, Choices } from "./Controls";

export function ChangeCaseDropdown({ editor }: { editor: Editor }) {
  return <Menu label="Change Case" icon="Aa">
    <Choices values={["Sentence case.", "lowercase", "UPPERCASE", "Capitalize Each Word", "tOGGLE cASE"]}
      choose={mode => changeCase(editor, mode)} />
  </Menu>;
}
