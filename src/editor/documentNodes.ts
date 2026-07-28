import {css} from "./fidelity";
import type {DOMOutputSpec} from "@tiptap/pm/model";
import { TextSelection } from "@tiptap/pm/state";
import { Contents } from "./contents";
import { TabSpace } from "./tabStops";
import { ShapeNode } from "./shapes";
import { tableFormat, cellFormat } from "./tableFormat";
import { NoteReference } from "./notes";
import { Extension, Mark, Node, type Editor, type JSONContent } from "@tiptap/react";
import { tableEditing, goToNextCell, addRowAfter } from "@tiptap/pm/tables";

const roles: Record<string, string> = { table: "table", tableRow: "row", tableCell: "cell", tableHeader: "header_cell" };
const tables = Extension.create({
  name: "documentTables",
  extendNodeSchema(extension) {
    return roles[extension.name] ? { tableRole: roles[extension.name] } : {};
  },
  addProseMirrorPlugins: () => [tableEditing()],
  addKeyboardShortcuts() {
    return {
      Tab: () => {
        const { state, dispatch } = this.editor.view;
        if (goToNextCell(1)(state, dispatch)) return true;
        if (!this.editor.isActive("table") || !addRowAfter(state, dispatch)) return false;
        return goToNextCell(1)(this.editor.state, dispatch);
      },
      "Shift-Tab": () => goToNextCell(-1)(this.editor.state, this.editor.view.dispatch),
    };
  },
});

const table = Node.create({
  name: "table", group: "block", content: "tableRow+", isolating: true,
  addAttributes: () => ({ ...tableFormat, fit: { default: "window" }, width: { default: 2,parseHTML:el=>el.hasAttribute("fit")?Number(el.getAttribute("width"))||2:2,rendered:false },caption:{default:null,rendered:false,parseHTML:el=>(el as HTMLTableElement).caption?.textContent??null}, columns:{default:null,rendered:false,parseHTML:el=>{const cols=Array.from(el.querySelectorAll<HTMLElement>(":scope > colgroup > col")).flatMap(col=>Array<string>(Math.min(256,Number(col.getAttribute("span"))||1)).fill(css(col.style.cssText)));return cols.length?JSON.stringify(cols):null}} }),
  parseHTML: () => [{ tag: "table" },{tag:"caption",ignore:true}],
  renderHTML: ({ node,HTMLAttributes }) => {
    const children:DOMOutputSpec[]=[];
    if(node.attrs.caption!=null) children.push(["caption",String(node.attrs.caption)]);
    if(node.attrs.columns){
      const cols:string[]=JSON.parse(node.attrs.columns);
      children.push(["colgroup",...cols.map((c):DOMOutputSpec=>["col",{style:css(c)}])]);
    }
    return ["table", { ...HTMLAttributes,width:node.attrs.fit==="fixed"?node.attrs.width:undefined,
    style: [HTMLAttributes.style,node.attrs.fit === "fixed" ? "width:" + node.firstChild!.childCount * Number(node.attrs.width) + "cm" : ""].filter(Boolean).join(";") }, ...children, ["tbody", 0]];
  },
});
const row = Node.create({
  name: "tableRow", content: "(tableCell | tableHeader)+",
  addAttributes:()=>({section:{default:null,parseHTML:el=>["thead","tfoot"].includes(el.parentElement?.localName??"")?el.parentElement?.localName:el.dataset.adSection??null,renderHTML:a=>a.section?{"data-ad-section":a.section}:{}},
    rowHeight:{default:null,parseHTML:el=>el.style.height.endsWith("px")?parseFloat(el.style.height)||null:null,
    renderHTML:a=>a.rowHeight?{style:"height:"+Number(a.rowHeight)+"px"}:{}}}),
  parseHTML: () => [{ tag: "tr" }], renderHTML: ({HTMLAttributes}) => ["tr", HTMLAttributes, 0],
});
const cells = ["td", "th"].map(tag => Node.create({
  name: tag === "td" ? "tableCell" : "tableHeader", isolating: true, content: "block+",
  addAttributes: () => ({
    ...cellFormat,
    colspan: { default: 1, parseHTML: el => Number(el.getAttribute("colspan")) || 1 },
    rowspan: { default: 1, parseHTML: el => Number(el.getAttribute("rowspan")) || 1 },
    colwidth: { default:null, parseHTML:el=>{
      const widths=el.dataset.colwidth?.split(",").map(Number);
      return widths?.length===Number(el.getAttribute("colspan")||1) && widths.every(w=>w>0 && isFinite(w))?widths:null;
    }, renderHTML:a=>Array.isArray(a.colwidth)?{"data-colwidth":a.colwidth.join(","),
      style:"width:"+a.colwidth.reduce((sum:number,w:number)=>sum+Number(w),0)+"px"}:{} },
  }),
  parseHTML: () => [{ tag }], renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
}));

export function para(value = ""): JSONContent {
  return { type: "paragraph", content: value ? [{ type: "text", text: value }] : [] };
}
export function insertTable(editor: Editor, rows: number, cols: number, fit = "window", width = 2, data: string[][] = [], header = false) {
  if (rows < 1 || cols < 1 || rows > 100 || cols > 30) return false;
  return editor.chain().focus().insertContent({
    type: "table", attrs: { fit, width },
    content: Array.from({ length: rows }, (_, r) => ({
      type: "tableRow", content: Array.from({ length: cols }, (_, c) => ({
        type: header && !r ? "tableHeader" : "tableCell", content: [para(data[r]?.[c])],
      })),
    })),
  }).run();
}

export function insertBreak(editor: Editor, kind = "Page", blank = false) {
  const marker = { type: "pageBreak", attrs: { kind } };
  const { selection } = editor.state;
  if (selection.$from.depth !== 1) {
    // A page boundary belongs between blocks, outside the current table or list.
    const end = selection.$from.depth ? selection.$from.after(1) : selection.to;
    return editor.chain().focus().insertContentAt(end, blank ? [marker,para(),marker,para()] : [marker,para()]).run();
  }
  const tail = selection.$to.parentOffset === selection.$to.parent.content.size;
  const content = blank ? [marker,para(),marker] : [marker];
  return editor.chain().focus().insertContent(tail ? [...content,para()] : content)
    .command(({tr})=>{
      const anchor = selection.from;
      let pos = -1;
      tr.doc.forEach((node,offset)=>{
        if(pos < 0 && offset >= anchor-1 && node.type.name==="pageBreak") pos=offset+1;
      });
      if(pos>=0) tr.setSelection(TextSelection.near(tr.doc.resolve(pos),1));
      tr.setMeta("scrollToBreak",true);
      return true;
    }).run();
}

const split = Node.create({
  name: "pageBreak", group: "block", atom: true, selectable: true,
  addAttributes: () => ({ kind: { default: "Page" } }),
  parseHTML: () => [{ tag: "div[data-break]" }],
  renderHTML: ({ node }) => ["div", { "data-break": node.attrs.kind, kind: node.attrs.kind, contenteditable: "false" }, node.attrs.kind + " break"],
  addKeyboardShortcuts() {
    return { "Mod-Enter": () => insertBreak(this.editor) };
  },
});

const box = Node.create({
  name: "textBox", group: "block", content: "block+", defining: true, isolating: true, draggable: true,
  addAttributes: () => ({ design: { default: "Simple Text Box" }, width: { default: 100 }, height: { default: 0 } }),
  parseHTML: () => [{ tag: "aside[design]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["aside", { ...HTMLAttributes,
    style: "width:" + Number(node.attrs.width) + "%;min-height:" + Number(node.attrs.height) + "px" }, 0],
});

// Only named presets can select a filter. Never interpolate an imported CSS filter.
export const pictureFilters={
  "Black and White":"grayscale(1)",Sepia:"sepia(1)",Vivid:"saturate(1.6)",
  "Brighten":"brightness(1.2)",Darken:"brightness(.8)","High Contrast":"contrast(1.4)",
  Negative:"invert(1)",Soft:"blur(1px)",Shadow:"drop-shadow(2px 3px 3px #0005)",
};
import {sides} from "./pictureEditsData";
import {crops,camera,validKey} from "./pictureEffects";
const picture = Node.create({
  name: "picture", group: "block", atom: true, draggable: true,
  addAttributes: () => ({
    sideCrop:{default:null,parseHTML:el=>el.getAttribute("data-ad-sides"),
      renderHTML:a=>sides(a.sideCrop)?{"data-ad-sides":a.sideCrop}:{}},
    brushSource:{default:null,parseHTML:el=>el.getAttribute("data-ad-original"),
      renderHTML:a=>a.brushSource?{"data-ad-original":a.brushSource}:{}},
    brushState:{default:null,parseHTML:el=>el.getAttribute("data-ad-brush"),
      renderHTML:a=>a.brushState?{"data-ad-brush":a.brushState}:{}},
    pictureBase:{default:null,parseHTML:el=>el.getAttribute("data-ad-base"),
      renderHTML:a=>a.pictureBase?{"data-ad-base":a.pictureBase}:{}},
    cropShape:{default:null,parseHTML:el=>el.getAttribute("data-ad-crop"),
      renderHTML:a=>Object.hasOwn(crops,a.cropShape)?{"data-ad-crop":a.cropShape}:{}},
    transparentColor:{default:null,parseHTML:el=>el.getAttribute("data-ad-key"),
      renderHTML:a=>validKey(a.transparentColor)?{"data-ad-key":a.transparentColor}:{}},
    projection:{default:null,parseHTML:el=>el.getAttribute("data-ad-projection"),
      renderHTML:a=>camera(a.projection)?{"data-ad-projection":a.projection}:{}},
    photoEffect:{default:null,parseHTML:el=>el.getAttribute("data-ad-photo"),
      renderHTML:a=>Object.hasOwn(pictureFilters,a.photoEffect)?{"data-ad-photo":a.photoEffect,
        style:"filter:"+pictureFilters[a.photoEffect as keyof typeof pictureFilters]}:{}},
    ...Object.fromEntries(Object.entries({ src: "", alt: "", width: 55,
    angle: 0, align: "center", wrap: "none", layer: 0, x: 0, y: 0, groupId: "" }).map(([key, value]) => [key, { default: value }]))}),
  parseHTML: () => [{ tag: "img[src]" }],
  renderHTML: ({ node, HTMLAttributes }) => {
    const a = node.attrs;
    const margin = a.align === "left" ? "0 auto 0 0" : a.align === "right" ? "0 0 0 auto" : "0 auto";
    const wrap = ["left","right"].includes(a.wrap) ? a.wrap : "none";
    const {style="",...rest}=HTMLAttributes;
    return ["img", { ...rest, style: `width:${Number(a.width)}%;margin:${margin};float:${wrap};position:relative;left:${Number(a.x)}px;top:${Number(a.y)}px;z-index:${Number(a.layer)};transform:rotate(${Number(a.angle)}deg);${style}` }];
  },
});

const note = Mark.create({
  name: "comment", inclusive: false,
  addAttributes: () => ({ title: { default: "" } }),
  parseHTML: () => [{ tag: "mark[title]" }],
  renderHTML: ({ HTMLAttributes }) => ["mark", HTMLAttributes, 0],
});
const bookmark = Node.create({
  name: "bookmark", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ name: { default: "" } }),
  parseHTML: () => [{ tag: "span[data-bookmark]" }],
  renderHTML: ({ node }) => ["span", { "data-bookmark": "", name: node.attrs.name, id: "doc-" + node.attrs.name, title: node.attrs.name }, "⚑"],
});
const attachment = Node.create({
  parseHTML:()=>[{tag:"a[download][href]",priority:110,getAttrs:el=>({data:el.getAttribute("href"),filename:el.getAttribute("download")})}],
  name: "attachment", group: "block", atom: true,
  addAttributes: () => ({ data: { default: "" }, filename: { default: "" } }),
  renderHTML: ({ node }) => ["a", { download: node.attrs.filename, href: node.attrs.data, class: "attachment" }, "📎 " + node.attrs.filename],
});
const movie = Node.create({
  parseHTML:()=>[{tag:"video[src]"}],
  name: "video", group: "block", atom: true,
  addAttributes: () => ({ src: { default: "" } }),
  renderHTML: ({ node }) => ["video", { controls: "", preload: "none", src: node.attrs.src }],
});

export const documentNodes = [tables, table, row, ...cells, TabSpace, split, picture, ShapeNode, box, note, bookmark, attachment, movie, Contents, NoteReference];

