import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { Paintbrush } from "lucide-react";
import { Tool } from "./Controls";

export function FormatPainterDropdown({ editor }: { editor: Editor }) {
  const [sample, setSample] = useState<{ name: string; attrs: Record<string, unknown> }[] | null>(null);
  function paint() {
    if (!sample) {
      const { selection: { $from }, storedMarks } = editor.state;
      const marks = storedMarks ?? $from.nodeAfter?.marks ?? $from.marks();
      setSample(marks.filter(m => m.type.name !== "link").map(m => ({ name: m.type.name, attrs: m.attrs })));
      editor.view.focus();
      return;
    }
    const chain = editor.chain().focus();
    for (const name of ["bold","italic","strike","underline","fontStyle","sub","sup","code"]) chain.unsetMark(name);
    for (const { name, attrs } of sample) chain.setMark(name, attrs);
    chain.run();
    setSample(null);
  }
  return <Tool label={sample ? "Apply copied formatting" : "Format Painter"} active={!!sample} onClick={paint}>
    <Paintbrush />{sample ? "Apply" : null}
  </Tool>;
}
