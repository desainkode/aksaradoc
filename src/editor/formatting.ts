import { Extension, Mark, type Editor } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";

export const pastePlain = new PluginKey<boolean>("pastePlain");

export const PastePreference = Extension.create({
  name: "pastePreference",
  addProseMirrorPlugins() {
    return [new Plugin<boolean>({
      key: pastePlain,
      state: {
        init: () => false,
        apply: (tr, previous) => tr.getMeta(pastePlain) ?? previous,
      },
      props: {
        handlePaste(view, event) {
          const text = event.clipboardData?.getData("text/plain");
          if (!text || !pastePlain.getState(view.state)) return false;
          // pasteText creates a synthetic event without clipboardData.
          return view.pasteText(text);
        },
      },
    })];
  },
});

export function clearFormat(editor: Editor) {
  return editor.chain().focus().unsetAllMarks().clearNodes().command(({ tr }) => {
    if (tr.selection.empty) tr.setStoredMarks([]);
    return true;
  });
}

// Use separate attributes so changing one property preserves mixed formatting.
function cssAttributes(...properties: string[]) {
  return Object.fromEntries(properties.map(property => [property, {
    default: null,
    parseHTML: (element: HTMLElement) => {
      const value = element.style.getPropertyValue(property);
      if (/url\s*\(/i.test(value)) return null;
      return value || null;
    },
    renderHTML: (attrs: Record<string, string>) =>
      attrs[property] ? { style: property + ":" + attrs[property] } : {},
  }]));
}

export const FontStyle = Mark.create({
  name: "fontStyle",
  addAttributes: () => ({
    outlinePattern: {
      default: null,
      parseHTML: element => element.getAttribute("data-outline-pattern"),
      renderHTML: attrs => attrs.outlinePattern ? { "data-outline-pattern": attrs.outlinePattern } : {},
    },
    ...cssAttributes("font-family", "font-size", "color", "background-color",
    "text-shadow", "-webkit-text-stroke-width", "-webkit-text-stroke-color",
    "-webkit-box-reflect", "font-variant-numeric", "font-variant-ligatures", "font-feature-settings",
    "background-image", "background-clip", "-webkit-text-fill-color"),
  }),
  parseHTML: () => [{ tag: "span:not([data-ad-token]):not([data-bookmark]):not([data-stop]):not([field]):not([data-tab]):not([data-tab-space]):not([data-note-kind])",priority:30 }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes, 0],
});

export const Scripts = ["sub", "sup"].map(tag => Mark.create({
  name: tag,
  excludes: "sub sup",
  parseHTML: () => [{ tag }],
  renderHTML: () => [tag, 0],
}));

export const blockProps = ["text-indent", "text-align", "margin-right", "margin-left", "line-height", "margin-top",
  "margin-bottom", "background-color", "border", "border-bottom"];

export const ParagraphFormat = Extension.create({
  name: "paragraphFormat",
  addGlobalAttributes: () => [
    { types: ["paragraph"], attributes: {
      titleStyle:{default:false,keepOnSplit:false,parseHTML:el=>el.hasAttribute("data-title-style"),
        renderHTML:a=>a.titleStyle?{"data-title-style":"true"}:{}},
      dropCap: { default:false, parseHTML: el=>el.hasAttribute("data-drop"), renderHTML: a=>a.dropCap?{"data-drop":"true"}:{} } } },
    { types: ["paragraph", "heading"], attributes: {...cssAttributes(...blockProps),
      ...Object.fromEntries(["outline","contextual","keepNext","keepLines","widows","pageBefore","lineRule"].map(key=>{
        const name="data-para-"+key.toLowerCase();
        return [key,{default:null,parseHTML:(el:HTMLElement)=>el.getAttribute(name),
          renderHTML:(a:Record<string,string>)=>a[key]?{[name]:a[key]}:{}}];
      })),
      "line-height":{
        default:null,
        parseHTML:el=>{
          const min=el.getAttribute("data-min-line");
          return min&&/^\d+(\.\d+)?pt$/.test(min)?min:el.style.lineHeight||null;
        },
        renderHTML:a=>{
          const v=a["line-height"];
          if(!v)return {};
          return a.lineRule==="atLeast"&&/^\d+(\.\d+)?pt$/.test(v)
            ?{"data-min-line":v,style:"line-height:max(1.2em,"+v+")"}:{style:"line-height:"+v};
        },
      },
      tabStops:{default:null,parseHTML:el=>el.dataset.tabStops || null,
        renderHTML:a=>a.tabStops?{"data-tab-stops":a.tabStops}:{}},
    } },
    { types: ["underline"], attributes: {
      ...cssAttributes("text-decoration-style", "text-decoration-thickness", "text-decoration-color", "text-underline-offset"),
      dashDot: {
        default: false,
        parseHTML: element => element.hasAttribute("data-dash-dot"),
        renderHTML: attrs => attrs.dashDot ? { "data-dash-dot": "true",
          style: "--underline-ink:" + (attrs["text-decoration-color"] || "currentColor") } : {},
      },
    } },
    { types: ["orderedList","bulletList"], attributes: {...cssAttributes("list-style-type"),listPattern:{default:null,parseHTML:el=>el.dataset.pattern||null,renderHTML:a=>a.listPattern?{"data-pattern":a.listPattern}:{}}} },
  ],
});

export type Format = Record<string, string | null>;

export function font(editor: Editor, attrs: Format) {
  editor.chain().focus().setMark("fontStyle", attrs).run();
}

export function paragraph(editor: Editor, attrs: Format) {
  editor.chain().focus().updateAttributes("paragraph", attrs).updateAttributes("heading", attrs).run();
}

export function changeCase(editor: Editor, mode: string) {
  const { doc, selection: { from, to }, tr, schema } = editor.state;
  if (from === to) return;
  let sentence = true;
  let word = true;
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.isTextblock || node.type.name === "hardBreak") sentence = word = true;
    if (!node.isText) return;
    const start = Math.max(pos, from);
    const end = Math.min(pos + node.nodeSize, to);
    const text = node.text!.slice(start - pos, end - pos);
    const output = Array.from(text, char => {
      const lower = char.toLowerCase();
      const upper = char.toUpperCase();
      const capitalize = mode === "UPPERCASE" || (mode === "Sentence case." && sentence)
        || (mode === "Capitalize Each Word" && word) || (mode === "tOGGLE cASE" && char === lower);
      if (/[.!?]/.test(char)) sentence = true;
      if (lower !== upper) sentence = false;
      word = !/[\p{L}\p{M}\p{N}']/u.test(char);
      return capitalize ? upper : lower;
    }).join("");
    if (text !== output) tr.replaceWith(tr.mapping.map(start), tr.mapping.map(end), schema.text(output, node.marks));
  });
  tr.setSelection(TextSelection.between(tr.doc.resolve(from), tr.doc.resolve(tr.mapping.map(to))));
  editor.view.dispatch(tr);
  editor.view.focus();
}

export function sortBlocks(editor: Editor, descending: boolean) {
  const { selection: { $from, $to }, tr } = editor.state;
  const range = $from.blockRange($to, node => node.type.name !== "listItem");
  if (!range) return;
  const { parent, startIndex, endIndex } = range;
  const whole = endIndex - startIndex === 1 && editor.state.selection.empty;
  const first = whole ? 0 : startIndex;
  const last = whole ? parent.childCount : endIndex;
  const nodes = Array.from({ length: last - first }, (_, i) => parent.child(i + first));
  if (nodes.length < 2 || !nodes.every(n => n.isTextblock || n.type.name === "listItem")) return;
  const collator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });
  const offset = whole ? $from.start(range.depth) : range.start;
  if (nodes.at(-1)?.isTextblock && !nodes.at(-1)?.content.size) nodes.pop();
  if (nodes.length < 2) return;
  const length = nodes.reduce((sum, node) => sum + node.nodeSize, 0);
  nodes.sort((a,b) => collator.compare(a.textContent,b.textContent) * (descending ? -1 : 1));
  tr.replaceWith(offset, offset + length, nodes);
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}




