import {
  Extension,
  Node,
  type Extensions,
  type Editor,
  type JSONContent,
} from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import type { Integration, Protection } from "../../types/integration";
import {
  allowed,
  css,
  issue,
  prepare,
  parseHTML,
  register,
  report,
  tokenRE,
} from "./fidelity";
import { checked, fromJSON } from "./documentFile";
import { blockProps } from "./formatting";

export function decode(value: unknown): string[][] {
  try {
    const list = JSON.parse(String(value));
    return Array.isArray(list) ? list.filter(Array.isArray) : [];
  } catch {
    return [];
  }
}
function key(n: PMNode) {
  const attributes = decode(n.attrs.extraAttrs);
  for (const name of ["data-block", "data-reference", "id"]) {
    const value = attributes.find(([k]) => k === name)?.[1];
    if (value) return value;
  }
}
export function locks(doc: PMNode, p: Integration) {
  const result: { node: PMNode; pos: number; rule: Protection }[] = [];
  if (p.protectedContent?.length)
    doc.descendants((node, pos) => {
      const id = key(node);
      const rule = p.protectedContent!.find((r) => r.id === id);
      if (rule) result.push({ node, pos, rule });
    });
  return result;
}
export function permits(before: PMNode, after: PMNode, p: Integration,
  mapping?: import("@tiptap/pm/transform").Mapping) {
  if (!p.protectedContent?.length) return true;
  const prev = locks(before, p),
    next = locks(after, p);
  for (const { rule, node, pos } of prev) {
    const matches = next.filter((t) => t.rule === rule);
    if (!matches.length) {
      if (!rule.removable) return false;
      continue;
    }
    if (
      matches.length !== 1 ||
      (!rule.editable && !rule.replaceable && !node.eq(matches[0].node))
    )
      return false;
    if (!rule.movable) {
      // Ordinary edits before a protected block may shift its position.
      // Whole-document replacements have no useful mapping, so check its path.
      const mapped=mapping?.mapResult(pos,1);
      if (mapped && !mapped.deleted) {
        if (mapped.pos!==matches[0].pos) return false;
      } else {
        const a=before.resolve(pos),b=after.resolve(matches[0].pos);
        if(a.depth!==b.depth) return false;
        for(let depth=0;depth<=a.depth;depth++) {
          if(a.index(depth)!==b.index(depth) || a.node(depth).type!==b.node(depth).type ||
            key(a.node(depth))!==key(b.node(depth))) return false;
        }
      }
    }
  }
  return true;
}

const spanProps = [
  "font-family",
  "font-size",
  "color",
  "background-color",
  "text-shadow",
  "font-variant-numeric",
  "font-variant-ligatures",
  "font-feature-settings",
  "background-clip",
  "-webkit-text-fill-color",
  "-webkit-text-stroke-width",
  "-webkit-text-stroke-color",
];
function preservation(p: Integration) {
  return Extension.create({
    name: "documentFidelity",
    priority: 1100,
    addGlobalAttributes() {
      return [
        {
          types: [
            "paragraph",
            "heading",
            "blockquote",
            "orderedList",
            "bulletList",
            "listItem",
            "table",
            "tableHeader",
            "tableCell",
            "tableRow",
            "fontStyle",
            "semanticBlock",
            "variableSlot",
            "picture",
            "bold",
            "italic",
            "underline",
            "strike",
            "link",
            "horizontalRule",
            "codeBlock",
          ],
          attributes: {
            extraStyle: {
              default: null,
              parseHTML: (el) => {
                const skip = [
                  ...(el.matches("p,h1,h2,h3,h4,h5,h6")
                    ? blockProps
                    : el.matches("span")
                      ? spanProps
                      : el.matches("ol,ul")
                        ? ["list-style-type"]
                        : []),
                ];
                if (el.matches("td,th") && el.hasAttribute("data-colwidth"))
                  skip.push("width");
                if (el.localName === "img" && el.hasAttribute("wrap")) {
                  if (el.style.width === el.getAttribute("width") + "%")
                    skip.push("width");
                  if (["0px auto","0px auto 0px 0px","0px 0px 0px auto"].includes(el.style.margin))
                    skip.push("margin","margin-left","margin-right","margin-top","margin-bottom");
                }
                return css(el.style.cssText, skip) || null;
              },
              renderHTML: (a) =>
                a.extraStyle ? { style: css(a.extraStyle) } : {},
            },
            extraAttrs: {
              default: null,
              keepOnSplit: false,
              parseHTML: (el) => {
                const list = Array.from(el.attributes)
                  .filter((a) => allowed(el.localName, a.name, a.value, p))
                  .map((a) => [a.name, a.value, el.localName]);
                return list.length ? JSON.stringify(list) : null;
              },
              renderHTML: (a) =>
                Object.fromEntries(
                  decode(a.extraAttrs)
                    .filter(([k, v, t]) => allowed(t, k, v, p))
                    .map(([k, v]) => [k, v]),
                ),
            },
          },
        },
        {
          types: ["tableRow", "listItem"],
          attributes: Object.fromEntries(
            ["before", "after"].map((k) => [
              "marker" + k,
              {
                default: null,
                keepOnSplit: false,
                parseHTML: (el: HTMLElement) => el.getAttribute("data-ad-" + k),
                renderHTML: (a: Record<string, string>) =>
                  a["marker" + k] ? { ["data-ad-" + k]: a["marker" + k] } : {},
              },
            ]),
          ),
        },
      ];
    },
    onBeforeCreate({ editor }) {
      register(editor.schema, p);
      const initial = editor.options.content;
      if (!initial || Array.isArray(initial)) return;
      try {
        editor.options.content =
          typeof initial === "string"
            ? checked(parseHTML(initial, editor.schema).doc)
            : fromJSON(initial, editor.schema);
      } catch {
        editor.options.content = {
          type: "doc",
          content: [{ type: "paragraph" }],
        };
        p.onError?.(Error("Invalid initial document"));
      }
    },
    addProseMirrorPlugins() {
      return [
        new Plugin({
          filterTransaction(tr, state) {
            if (!tr.docChanged) return true;
            if (!permits(state.doc, tr.doc, p, tr.mapping)) return false;
            if (p.protectedContent?.length) {
              for (const { rule, node, pos } of locks(state.doc, p)) {
                if (
                  rule.movable ||
                  (rule.removable &&
                    !locks(tr.doc, p).some((x) => x.rule === rule))
                )
                  continue;
                const mapped = tr.mapping.mapResult(pos, 1);
                if (
                  mapped.deleted &&
                  !rule.replaceable &&
                  !rule.editable &&
                  (pos >= tr.doc.content.size || !tr.doc.nodeAt(pos)?.eq(node))
                )
                  return false;
              }
            }
            if (
              tr.steps.every((step) => {
                const json = step.toJSON();
                return (
                  json.stepType === "replace" &&
                  (!json.slice ||
                    json.slice.content?.every(
                      (n: JSONContent) => n.type === "text" && !n.marks?.length,
                    ))
                );
              })
            )
              return true;
            try {
              checked(tr.doc);
              return true;
            } catch {
              p.onError?.(Error("Invalid document change"));
              return false;
            }
          },
          appendTransaction(transactions, _old, state) {
            if (
              !p.template?.enabled ||
              p.template.protectVariables === false ||
              !transactions.some(
                (t) => t.docChanged && !t.getMeta("externalValue"),
              ) ||
              !state.selection.empty
            )
              return null;
            const { $from } = state.selection;
            if (!$from.parent.isTextblock || $from.parent.type.spec.code)
              return null;
            const left = $from.nodeBefore;
            if (!left?.isText || left.marks.some((m) => m.type.name === "code"))
              return null;
            const match = Array.from(left.text!.matchAll(tokenRE(p))).at(-1);
            if (!match || match.index! + match[0].length !== left.text!.length)
              return null;
            const atom = state.schema.nodes.placeholder.create(
              { token: match[0] },
              null,
              left.marks,
            );
            return state.tr.replaceWith(
              $from.pos - match[0].length,
              $from.pos,
              atom,
            );
          },
          props: {
            handlePaste(view, event) {
              if (
                !p.template?.enabled ||
                p.template.protectVariables === false ||
                event.clipboardData?.getData("text/html")
              )
                return false;
              const text = event.clipboardData?.getData("text/plain");
              if (!text || !tokenRE(p).test(text)) return false;
              const div = document.createElement("div");
              div.textContent = text;
              return view.pasteHTML(
                "<p>" + div.innerHTML.replace(/\r?\n/g, "<br>") + "</p>",
              );
            },
            transformPastedHTML(input) {
              const result = prepare(input, p);
              if (result.report.issues.length) {
                p.onImportWarning?.(result.report);
                p.onSourceFallback?.(input);
              }
              return result.report.summary.errors ? "" : result.root.innerHTML;
            },
            handleDOMEvents: Object.fromEntries(
              ["copy", "cut", "dragstart", "mousedown"].map((event) => [
                event,
                (view: Editor["view"], e: Event) => {
                  if (!p.protectedContent?.length) return false;
                  const { from, to } = view.state.selection;
                  for (const { node, pos, rule } of locks(view.state.doc, p)) {
                    const inside = view
                      .nodeDOM(pos)
                      ?.contains(e.target as globalThis.Node);
                    const overlap = from < pos + node.nodeSize && to > pos;
                    if (
                      (event === "mousedown" &&
                        inside &&
                        rule.selectable === false) ||
                      (event === "dragstart" &&
                        (inside || overlap) &&
                        !rule.movable) ||
                      (overlap && rule.copyable === false)
                    ) {
                      e.preventDefault();
                      return true;
                    }
                  }
                  return false;
                },
              ]),
            ),
          },
        }),
      ];
    },
  });
}
function token(p: Integration, block: boolean) {
  const tag = block ? "div" : "span",
    attr = block ? "data-ad-block-token" : "data-ad-token";
  return Node.create({
    name: block ? "placeholderBlock" : "placeholder",
    group: block ? "block" : "inline",
    inline: !block,
    atom: true,
    draggable: true,
    addAttributes: () => ({
      token: {
        default: "",
        rendered: false,
        parseHTML: (el) => el.getAttribute(attr),
      },
    }),
    parseHTML: () => [{ tag: tag + "[" + attr + "]", priority: 120 }],
    renderHTML: ({ node }) => [
      tag,
      { [attr]: node.attrs.token },
      String(node.attrs.token),
    ],
    renderText: ({ node }) => String(node.attrs.token),
    addNodeView:
      () =>
      ({ node }) => {
        const dom = document.createElement(tag);
        const raw = String(node.attrs.token),
          name = tokenRE(p).exec(raw)?.[2];
        const item = p.template?.variables?.find((v) => v.name === name);
        dom.className = "ad-token";
        dom.title = item?.description ?? raw;
        dom.textContent = item?.label ?? raw;
        return { dom };
      },
  });
}
export function extend(base: Extensions, p: Integration) {
  const block = Node.create({
    name: "semanticBlock",
    group: "block",
    content: "block*",
    defining: true,
    parseHTML: () => [
      {
        tag: "div:not([data-break]):not([data-ad-block-token]):not([data-toc-depth])",
        priority: 20,
        getAttrs: (el) => (el.attributes.length ? {} : false),
      },
    ],
    renderHTML: ({ HTMLAttributes }) => ["div", HTMLAttributes, 0],
  });
  const slot = Node.create({
    name: "variableSlot",
    group: "inline",
    inline: true,
    atom: true,
    parseHTML: () => [
      {
        tag: "span[data-variable]",
        priority: 80,
        getAttrs: (el) => (el.hasChildNodes() ? false : {}),
      },
    ],
    renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes],
  });
  const extensions = [
    ...base,
    preservation(p),
    block,
    Node.create({
      name: "opaqueLabel",
      inline: true,
      group: "inline",
      atom: true,
      addAttributes: () => ({
        tagName: {
          default: "unknown",
          rendered: false,
          parseHTML: (el) => el.getAttribute("data-ad-opaque"),
        },
      }),
      parseHTML: () => [{ tag: "span[data-ad-opaque]", priority: 200 }],
      renderHTML: ({ node }) => [
        "span",
        { "data-ad-opaque": String(node.attrs.tagName) },
        "[" + String(node.attrs.tagName) + "]",
      ],
      renderText: ({ node }) => "[" + String(node.attrs.tagName) + "]",
    }),
    slot,
    token(p, false),
    token(p, true),
  ];
  const names = new Set([
    "doc",
    "text",
    "paragraph",
    "heading",
    "bold",
    "italic",
    "link",
    "strike",
    "underline",
    "blockquote",
    "hardBreak",
    "horizontalRule",
    "history",
    "undoRedo",
    "listItem",
    "bulletList",
    "orderedList",
    "code",
    "codeBlock",
    "gapCursor",
    "dropCursor",
    ...extensions.map((x) => x.name),
  ]);
  for (const ext of p.extensions ?? []) {
    const index = extensions.findIndex((x) => x.name === ext.name);
    if (!names.has(ext.name)) {
      extensions.push(ext);
      names.add(ext.name);
    } else if (
      index >= 0 &&
      p.overrideExtensions?.includes(ext.name) &&
      !["documentFidelity", "documentTables"].includes(ext.name)
    )
      extensions[index] = ext;
    else
      p.onImportWarning?.(
        report([
          issue("duplicate_extension", "removed", { element: ext.name }),
        ]),
      );
  }
  return extensions.map((e) =>
    p.extensionOptions?.[e.name] ? e.configure(p.extensionOptions[e.name]) : e,
  );
}
