import {
  DOMParser as Parser,
  DOMSerializer,
  type Schema,
  type Node as Doc,
} from "@tiptap/pm/model";
import type {
  ImportOptions as Options,
  CompatibilityIssue as Issue,
  CompatibilityReport,
  Mode,
} from "../../types/integration";
import {readBrush,sides} from "./pictureEditsData";
const policies = new WeakMap<Schema, Options>();
export const register = (schema: Schema, p: Options) => policies.set(schema, p);
export const policy = (schema: Schema) => policies.get(schema) ?? {};
export function report(issues: Issue[] = []): CompatibilityReport {
  const count = (a: string) => issues.filter((i) => i.action === a).length;
  return {
    issues,
    supported: !issues.length,
    summary: {
      errors: issues.filter((i) => i.severity === "error").length,
      warnings: issues.filter((i) => i.severity === "warning").length,
      removed: count("removed"),
      normalized: count("normalized"),
      preserved: count("preserved"),
    },
  };
}
export function issue(
  code: string,
  action: Issue["action"] = "removed",
  extra: Partial<Issue> = {},
): Issue {
  return {
    code,
    action,
    message: code.replaceAll("_", " "),
    severity: action === "rejected" ? "error" : "warning",
    ...extra,
  };
}
export const styleKey = (k: string) =>
  /^(font-(family|size|weight|style|variant(-numeric|-ligatures)?|feature-settings)|text-(decoration(-(style|line|thickness|color))?|transform|align(-all|-last)?|indent|shadow|underline-offset)|color|background-(color|clip)|line-height|(letter|word)-spacing|vertical-align|direction|white-space|overflow-wrap|word-break|(min-|max-)?(width|height)|box-sizing|border-(collapse|spacing)|table-layout|caption-side|(page-)?break-(before|after|inside)|orphans|widows|list-style-(type|position)|writing-mode|-webkit-text-(fill-color|stroke-width|stroke-color)|(margin|padding)(-(top|right|bottom|left))?|border(-(top|right|bottom|left))?(-(width|style|color))?)$/.test(
    k,
  );
export const safeCSS = (v: string) =>
  !/[{}\\<>@]|\/\*|(?:url|src|image|image-set|element|expression|var|attr|paint|cross-fade)\s*\(/i.test(
    v,
  );
export function css(
  text: string,
  skip: string[] = [],
  warn?: (property: string) => void,
) {
  if (!text) return "";
  const style = document.createElement("span").style;
  style.cssText = text;
  for (const k of Array.from(style)) {
    if (
      k.startsWith("border-image-") &&
      /(^none$|^initial$|^100%$|^1$|^0$|^stretch$)/.test(
        style.getPropertyValue(k),
      )
    )
      continue;
    if (!styleKey(k) || !safeCSS(style.getPropertyValue(k))) {
      warn?.(k);
      style.removeProperty(k);
    } else if (style.getPropertyPriority(k))
      style.setProperty(k, style.getPropertyValue(k));
  }
  for (const k of skip) style.removeProperty(k);
  return style.cssText;
}
export function allowed(tag: string, k: string, v: string, p: Options) {
  if (
    typeof v !== "string" ||
    v.length > 4096 ||
    /^(on|xmlns|style$|src|href|form|action|is$|name$|contenteditable|slot$|shadowroot|nonce|autofocus|tabindex|data-ad-)/i.test(
      k,
    ) ||
    !/^[a-z][\w.-]*$/.test(k)
  )
    return false;
  if (k === "id")
    return (
      /^[a-z][\w.-]{0,127}$/i.test(v) &&
      !/^(location|document|window|constructor|prototype|forms|body|head|cookie|attributes|children|scripts)$/i.test(
        v,
      )
    );
  if (k === "class")
    return v.split(/\s+/).every((c) => p.allowedClasses?.includes(c));
  if (k === "dir") return /^(rtl|ltr|auto)$/.test(v);
  return (
    /^(title|lang|scope|reversed|aria-(label|description|hidden|level|roledescription)|data-block|data-reference|data-variable)$/.test(
      k,
    ) ||
    !!p.allowedAttributes?.[tag]?.includes(k) ||
    !!p.allowedAttributes?.["*"]?.includes(k)
  );
}
export function resource(src: unknown, p: Options, kind = "picture") {
  if (
    typeof src !== "string" ||
    src.length > (p.resources?.maxResourceSize ?? 16 * 1024 * 1024)
  )
    return false;
  if (kind === "attachment")
    return (
      /^data:[\w.+/-]*;base64,[a-z0-9+/=\s]+$/i.test(src) &&
      !/^data:[^;]*(html|svg|script|xml);/i.test(src)
    );
  if (/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(src))
    return p.resources?.embeddedImages !== false;
  if (kind !== "video" && !p.resources?.remoteImages) return false;
  try {
    const u = new URL(src);
    return (
      /^https?:$/.test(u.protocol) &&
      (!p.resources?.allowedProtocols ||
        p.resources.allowedProtocols.includes(u.protocol)) &&
      (!p.resources?.allowedOrigins ||
        p.resources.allowedOrigins.includes(u.origin))
    );
  } catch {
    return false;
  }
}
export function delimiters(p: Options) {
  return p.template?.delimiters ?? ["{{", "}}"];
}
export function tokenRE(p: Options) {
  const [l, r] = delimiters(p).map((x) =>
    x.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"),
  );
  if (!l || !r) throw Error("Empty template delimiter");
  return new RegExp(l + "\\s*([#^/]?)([\\w.:-]+)\\s*" + r, "g");
}
export const isToken = (s: unknown, p: Options) =>
  typeof s === "string" && tokenRE(p).exec(s)?.[0] === s;
const tags = new Set(
  "div p h1 h2 h3 h4 h5 h6 b strong em i s del u strike code pre mark sub sup ul ol li blockquote hr br a img span table tbody tr td th thead tfoot caption col colgroup aside figure video".split(
    " ",
  ),
);
const internal =
  /^(data-(break|ad-shape|ad-photo|ad-base|ad-original|ad-brush|ad-sides|ad-crop|ad-key|ad-projection|colwidth|options|theme|tablealign|repeatrows|fill|horizontal|vertical|direction|padding|diagonal|edge(top|bottom|left|right)|outline-pattern|dash-dot|tab-stops|pattern|min-line|para-(outline|contextual|keepnext|keeplines|widows|pagebefore|linerule)|drop|title-style|bookmark|stop|tab|tab-space|note|note-kind|toc|toc-depth|pm-slice|ad-token|ad-opaque|ad-block-token)|kind|design|width|height|align|angle|wrap|layer|x|y|groupid|field|colspan|rowspan|span|start|type|fit|name|download|controls|preload|alt|target|rel)$/;
export function prepare(
  input: string,
  p: Options = {},
  mode: Mode = p.compatibility?.mode ?? "preserve",
) {
  const issues: Issue[] = [];
  const root = document.createElement("template"),
    limits = p.resources;
  if (input.length > (limits?.maxDocumentSize ?? 32 * 1024 * 1024)) {
    issues.push(issue("document_too_large", "rejected"));
    input = "";
  }
  // Diagnose incomplete paired tags that the browser would silently repair.
  const paired = [
    "table",
    "div",
    "span",
    "strong",
    "em",
    "b",
    "i",
    "u",
    "blockquote",
    "ol",
    "ul",
    "pre",
  ];
  // Diagnostics only. The inert DOM parser and allowlists still enforce policy.
  const openElements: {tag:string; offset:number}[]=[];
  const name=/<(\/?)([a-z][\w:-]*)\b/iy;
  function malformed(offset:number,element?:string) {
    const prefix=input.slice(0,offset);
    const line=(prefix.match(/\n/g)?.length??0)+1;
    issues.push(issue("malformed_html","fallback",{
      element,location:line+":"+(offset-prefix.lastIndexOf("\n")),
    }));
  }
  for(let i=0;i<input.length;) {
    const offset=input.indexOf("<",i);
    if(offset<0) break;
    if(input.startsWith("<!--",offset)) {
      const end=input.indexOf("-->",offset+4);
      if(end<0) {malformed(offset);break;}
      i=end+3;
      continue;
    }
    name.lastIndex=offset;
    const match=name.exec(input);
    if(!match) {i=offset+1;continue;}
    const tag=match[2].toLowerCase();
    let quote="";
    for(i=name.lastIndex;i<input.length;i++) {
      const c=input[i];
      if(quote) {if(c===quote) quote="";}
      else if(c==="'"||c==='"') quote=c;
      else if(c===">"||c==="<") break;
    }
    if(input[i]!==">") {malformed(offset,tag);break;}
    i++;
    if(!paired.includes(tag)) continue;
    if(!match[1]) openElements.push({tag,offset});
    else if(openElements.pop()?.tag!==tag) {malformed(offset,tag);break;}
  }
  if(openElements.length && !issues.some(x=>x.code==="malformed_html")) {
    const last=openElements[openElements.length-1];
    malformed(last.offset,last.tag);
  }
  const tokens: string[] = [];
  if (p.template?.enabled)
    input = input.replace(
      />([^<>]+)(?=<(?:tr|li|\/tbody|\/table|\/ol|\/ul|\/thead|\/tfoot)\b)/gi,
      (_, t: string) =>
        ">" +
        t.replace(tokenRE(p), (raw: string, kind: string) =>
          kind ? "<!--ad-section-" + (tokens.push(raw) - 1) + "-->" : raw,
        ),
    );
  root.innerHTML = input;
  const content = root.content;
  const title = content
    .querySelector("title")
    ?.textContent?.trim()
    .slice(0, 120);
  content.querySelectorAll("title").forEach((n) => n.remove());
  const add = (
    code: string,
    el: Element,
    extra: Partial<Issue> = {},
    action: Issue["action"] = "removed",
  ) => issues.push(issue(code, action, { element: el.localName, ...extra }));
  content
    .querySelectorAll(
      "script,style,iframe,object,embed,svg,math,form,template,noscript,link,base,meta,audio,source,canvas,input,button,textarea,select",
    )
    .forEach((el) => {
      add("blocked_element", el);
      el.remove();
    });
  const stack: string[] = [];
  const seen = new Set<string>();
  for (const el of Array.from(content.querySelectorAll<HTMLElement>("*"))) {
    const tag = el.localName;
    const original=el.getAttribute("data-ad-original");
    if(original!==null||el.hasAttribute("data-ad-brush")){
      if(tag!=="img"||!original?.startsWith("data:")||!resource(original,p)||!readBrush(el.getAttribute("data-ad-brush"))){
        el.removeAttribute("data-ad-original");
        el.removeAttribute("data-ad-brush");
        add("blocked_resource",el);
      }
    }
    if(!sides(el.getAttribute("data-ad-sides")))el.removeAttribute("data-ad-sides");
    const base=el.getAttribute("data-ad-base");
    if(base!==null && (tag!=="img" || !base.startsWith("data:") || !resource(base,p))){
      el.removeAttribute("data-ad-base");
      add("blocked_resource",el);
    }
    let depth = 0;
    for (let a = el.parentElement; a; a = a.parentElement)
      if (++depth > (limits?.maxDepth ?? 96)) {
        add("excess_depth", el, {}, "rejected");
        break;
      }
    if (issues.at(-1)?.action === "rejected") break;
    if (tag === "img" && el.hasAttribute("wrap")) {
      if(el.hasAttribute("data-ad-photo")) el.style.removeProperty("filter");
      for (const k of [
        "position",
        "float",
        "left",
        "top",
        "z-index",
        "transform",
      ])
        el.style.removeProperty(k);
    }
    if (
      !tags.has(tag) &&
      !(p.extensions?.length && Object.hasOwn(p.allowedAttributes ?? {}, tag))
    ) {
      add("unsupported_element", el, {}, "fallback");
      if (mode === "preserve" && !el.hasChildNodes()) {
        const label = document.createElement("span");
        label.setAttribute("data-ad-opaque", tag);
        label.textContent = "[" + tag + "]";
        el.replaceWith(label);
      } else el.replaceWith(...Array.from(el.childNodes));
      continue;
    }
    if (tag === "table" && (el as HTMLTableElement).rows.length === 0)
      add("empty_table", el, {}, "fallback");
    if (
      tag === "table" &&
      (el as HTMLTableElement).rows.length > (limits?.maxRows ?? 10000)
    ) {
      add("table_too_large", el, {}, "rejected");
      break;
    }
    if (
      tag === "tr" &&
      Array.from((el as HTMLTableRowElement).cells).reduce(
        (a, c) => a + c.colSpan,
        0,
      ) > (limits?.maxColumns ?? 256)
    ) {
      add("too_many_columns", el, {}, "rejected");
      break;
    }
    if (
      (tag === "img" || tag === "video") &&
      !resource(el.getAttribute("src"), p, tag)
    ) {
      add("blocked_resource", el);
      el.replaceWith(el.getAttribute("alt") ?? "");
      continue;
    }
    for (const { name: k, value: v } of Array.from(el.attributes)) {
      if (k === "style") {
        const clean = css(v, [], (property) =>
          add("unsupported_style", el, { property }),
        );
        for (const match of v.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)) {
          const key = match[1].toLowerCase();
          if (
            !el.style.getPropertyValue(key) &&
            !Array.from(el.style).includes(key)
          )
            add("invalid_style", el, { property: key });
        }
        if (clean) el.setAttribute(k, clean);
        else el.removeAttribute(k);
        continue;
      }
      if (k === "id" && seen.has(v)) {
        el.removeAttribute(k);
        add("duplicate_id", el);
        continue;
      }
      if (k === "id") seen.add(v);
      if (k === "src" && (tag === "img" || tag === "video")) continue;
      if (
        k === "href" &&
        tag === "a" &&
        (/^(https?:\/\/|mailto:|tel:|#)/i.test(v) ||
          (el.hasAttribute("download") && resource(v, p, "attachment")))
      )
        continue;
      if (internal.test(k) || allowed(tag, k, v, p)) continue;
      add("unsupported_attribute", el, { attribute: k });
      el.removeAttribute(k);
    }
    if (["td", "th", "col", "table", "tr", "img"].includes(tag))
      for (const key of ["width", "height"] as const) {
        const size = el.getAttribute(key);
        if (
          size &&
          !el.style[key] &&
          /^\d+(\.\d+)?(%|px|pt|cm|mm|in|em|rem)?$/.test(size) &&
          !el.hasAttribute("fit")
        )
          el.style[key] = /^\d+(\.\d+)?$/.test(size) ? size + "px" : size;
      }
    if (tag === "span" && el.parentElement?.localName === "span") {
      const parent = el.parentElement;
      el.style.cssText = css(parent.style.cssText + ";" + el.style.cssText);
    }
    if (
      tag === "tr" &&
      Array.from((el as HTMLTableRowElement).cells).some(
        (c) => c.rowSpan > 1000 || c.rowSpan < 1,
      )
    )
      add("invalid_span", el, {}, "rejected");
    if (
      tag === "col" &&
      (!Number.isInteger(Number(el.getAttribute("span") ?? 1)) ||
        Number(el.getAttribute("span")) < 0)
    )
      add("invalid_span", el, {}, "rejected");
    if (el.style.fontFamily && document.fonts?.check)
      try {
        if (!document.fonts.check("12px " + el.style.fontFamily))
          add("font_not_ready", el, {}, "preserved");
      } catch {
        add("font_unknown", el, {}, "preserved");
      }
    if (
      tag === "div" &&
      el.hasAttribute("data-break") &&
      !el.hasAttribute("kind")
    )
      el.setAttribute("kind", el.getAttribute("data-break") || "Page");
    if (tag === "caption" && el.childElementCount)
      add("plain_caption", el, {}, "normalized");
  }

  if (p.template?.enabled) {
    const walker = document.createTreeWalker(content, 128 | 4);
    const texts: ChildNode[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as ChildNode);
    for (const n of texts) {
      if (
        n.parentElement?.closest(
          "pre,code,[data-ad-token],[data-ad-block-token]",
        )
      )
        continue;
      const value =
        n.nodeType === 8
          ? (tokens[
              Number(/^ad-section-(\d+)$/.exec(n.nodeValue ?? "")?.[1])
            ] ?? "")
          : (n.textContent ?? "");
      let at = 0;
      const fragment = document.createDocumentFragment();
      for (const m of value.matchAll(tokenRE(p))) {
        const [raw, kind, key] = m;
        if (kind === "/") {
          if (stack.pop() !== key)
            issues.push(issue("unbalanced_section", "preserved"));
        } else if (kind) stack.push(key);
        else if (
          p.template.variables &&
          !p.template.variables.some((v) => v.name === key)
        )
          issues.push(issue("unregistered_variable", "preserved"));
        if (n.nodeType === 8) {
          const close = kind === "/";
          const comment = n as Comment;
          let el = close
            ? comment.previousElementSibling
            : comment.nextElementSibling;
          if (el?.matches("tbody,thead,tfoot"))
            el = close ? el.lastElementChild : el.firstElementChild;
          if (el?.matches("tr,li")) {
            const k = close ? "data-ad-after" : "data-ad-before";
            el.setAttribute(k, (el.getAttribute(k) ?? "") + raw);
            n.remove();
          } else {
            n.replaceWith(raw);
            issues.push(issue("section_location", "fallback"));
          }
          continue;
        }
        if (p.template.protectVariables === false) continue;
        fragment.append(value.slice(at, m.index));
        const span = document.createElement("span");
        span.setAttribute("data-ad-token", raw);
        fragment.append(span);
        at = m.index! + raw.length;
      }
      if (at) {
        fragment.append(value.slice(at));
        n.replaceWith(fragment);
      }
    }
  }
  if (stack.length) issues.push(issue("unclosed_section", "preserved"));
  if (
    tokens.length &&
    tokens.some(
      (t) =>
        !Array.from(
          content.querySelectorAll("[data-ad-before],[data-ad-after]"),
        ).some(
          (e) =>
            (e.getAttribute("data-ad-before") ?? "").includes(t) ||
            (e.getAttribute("data-ad-after") ?? "").includes(t),
        ),
    )
  )
    issues.push(issue("lost_section", "rejected"));
  if (mode === "strict" && issues.length)
    issues.push(issue("strict_import", "rejected"));
  return { root, title, report: report(issues) };
}
export function parseHTML(input: string, schema: Schema, mode?: Mode) {
  const p = policy(schema),
    result = prepare(input, p, mode);
  if (result.report.issues.length) {
    p.onImportWarning?.(result.report);
    if ((mode ?? p.compatibility?.mode) !== "permissive")
      p.onSourceFallback?.(input);
  }
  if (result.report.summary.errors) throw Error("Import rejected");
  const doc = Parser.fromSchema(schema).parse(result.root.content);
  return { doc, title: result.title };
}
export function serialize(doc: Doc) {
  const box = document.createElement("div");
  // Break labels belong to the editable view, never to exported document text.
  const base=DOMSerializer.fromSchema(doc.type.schema);
  const serializer=new DOMSerializer({
    ...base.nodes,
    pageBreak:node=>["div",{"data-break":node.attrs.kind,kind:node.attrs.kind}],
  },base.marks);
  box.append(serializer.serializeFragment(doc.content));
  box.querySelectorAll("table").forEach((table) => {
    const rows = Array.from(table.rows);
    if (!rows.some((row) => row.dataset.adSection)) return;
    Array.from(table.tBodies).forEach((t) => t.remove());
    let section: HTMLElement | undefined;
    for (const row of rows) {
      const tag = ["thead", "tfoot"].includes(row.dataset.adSection ?? "")
        ? row.dataset.adSection!
        : "tbody";
      if (!section || section.localName !== tag) {
        section = document.createElement(tag);
        table.append(section);
      }
      section.append(row);
      delete row.dataset.adSection;
    }
  });
  box
    .querySelectorAll<HTMLElement>("[data-ad-before],[data-ad-after]")
    .forEach((el) => {
      if (el.dataset.adBefore) el.before(el.dataset.adBefore);
      if (el.dataset.adAfter) el.after(el.dataset.adAfter);
      delete el.dataset.adBefore;
      delete el.dataset.adAfter;
    });
  box
    .querySelectorAll<HTMLElement>("[data-ad-token]")
    .forEach((el) => el.replaceWith(el.dataset.adToken ?? ""));
  return box.innerHTML;
}
