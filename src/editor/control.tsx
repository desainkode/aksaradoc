import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useImperativeHandle,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import { TextSelection, EditorState } from "@tiptap/pm/state";
import type {
  AksaraDocRef,
  Action,
  Content,
  Integration,
  Listener,
  SelectionRange,
  SetOptions,
  DocumentLayout,
  RunningData,
  CompatibilityReport,
  Feature,
} from "../../types/integration";
import {
  readDocument,
  settings,
  snapshot,
  checked,
  fromJSON,
  documentOptions,
  type OpenDocument,
} from "./documentFile";
import {
  delimiters,
  parseHTML,
  prepare,
  serialize,
  report,
  issue,
  isToken,
} from "./fidelity";
import { permits } from "./extensions";
import { papers, type useSettings } from "./workspace";
import type { useRunningParts } from "./runningParts";
import { wordCount } from "./wordCount";
import { Dialog } from "./components/Dialog";
import { paginate, printStyle } from "./print";

type Parts = ReturnType<typeof useRunningParts>;
type Space = ReturnType<typeof useSettings>;
async function printable(parts: Parts, s: Space["settings"]) {
  const host = document.createElement("div");
  host.className = "aksaradoc-root aksara-print-root";
  host.style.cssText = "position:fixed;left:-100000px;top:0";
  const pages = document.createElement("div");
  pages.className = "print-pages";
  host.append(pages);
  document.body.append(host);
  try {
    paginate(pages, s, parts);
    await Promise.all([
      document.fonts.ready,
      ...Array.from(pages.querySelectorAll("img"), (i) =>
        i.decode?.().catch(() => {}),
      ),
    ]);
    const info = paginate(pages, s, parts);
    if (info.oversized) throw Error("Content exceeds page size");
    const rules = Array.from(document.styleSheets).flatMap((sheet) => {
      try {
        return Array.from(sheet.cssRules, (r) => r.cssText).filter(
          (t) => t.includes(".aksaradoc-root") && !/@import/i.test(t),
        );
      } catch {
        return [];
      }
    });
    const css = rules.join("\n") + printStyle(s);
    if (!rules.length)
      throw Error("Load AksaraDoc CSS from an accessible stylesheet");
    return (
      '<!doctype html><html><head><meta charset="utf-8"><style>' +
      css.replace(/<\/style/gi, "<\\/style") +
      '</style></head><body><div class="aksaradoc-root aksara-print-root">' +
      pages.outerHTML +
      "</div></body></html>"
    );
  } finally {
    host.remove();
  }
}

export function useControl(
  props: Integration & { readOnly?: boolean },
  workspace: Space,
  setEditable: Dispatch<SetStateAction<boolean>>,
  replace: (file: OpenDocument) => void,
) {
  const parts = useRef<Parts>(null!);
  const latest = useRef(props);
  latest.current = props;
  const [notice, setNotice] = useState<CompatibilityReport>();
  const [api] = useState(() => ({}) as AksaraDocRef);
  const [listeners] = useState(() => new Set<Listener>());
  const [state] = useState(() => ({
    dirty: false,
    live: false,
    report: report(),
    selection: null as SelectionRange | null,
    source: "",
  }));
  const [options] = useState<Integration>(() => ({
    ...props,
    onSourceFallback(raw) {
      state.source = raw;
      queueMicrotask(() => latest.current.onSourceFallback?.(raw));
    },
    onImportWarning(r) {
      state.report = r;
      queueMicrotask(() => {
        latest.current.onImportWarning?.(r);
        if (latest.current.compatibility?.showWarnings) setNotice(r);
      });
    },
    onError(e) {
      queueMicrotask(() => latest.current.onError?.(e));
    },
  }));
  options.features = props.features;
  options.ribbon = props.ribbon;
  const s = workspace.settings;
  const get = (part: "body" | "header" | "footer" = "body") => {
    const e =
      part === "body" ? parts.current?.body : parts.current?.[part].editor;
    if (!state.live || !e || e.isDestroyed)
      throw Error("Editor is not mounted");
    return e;
  };
  const ready = () =>
    !!(
      state.live &&
      parts.current?.body &&
      !parts.current.body.isDestroyed &&
      parts.current.header.editor &&
      parts.current.footer.editor
    );
  const locked = (file: OpenDocument) => {
    if (!ready() || !options.protectedContent?.length) return false;
    const body = get();
    if (!permits(body.state.doc, body.schema.nodeFromJSON(file.body), options))
      return true;
    for (const part of ["header", "footer"] as const) {
      const schema = get(part).schema;
      for (const [key, doc] of Object.entries(
        parts.current[part].exportPart().documents,
      )) {
        const next = file[part]?.documents[key];
        if (
          !permits(
            schema.nodeFromJSON(doc),
            next
              ? schema.nodeFromJSON(next)
              : schema.topNodeType.createAndFill()!,
            options,
          )
        )
          return true;
      }
    }
    return false;
  };
  const writable = () =>
    ready() && !workspace.readOnly && s.mode !== "Read Mode";
  const active = () => {
    get();
    return parts.current.active ?? get();
  };
  const fail = (e: unknown) => {
    options.onError?.(e instanceof Error ? e : Error("Invalid document"));
    return false;
  };
  function parse(ed: Editor, input: Content, o: SetOptions = {}) {
    const json =
      typeof input === "string"
        ? checked(parseHTML(input, ed.schema, o.mode).doc)
        : fromJSON(input, ed.schema);
    return ed.schema.nodeFromJSON(json);
  }
  function set(
    ed: Editor,
    input: Content,
    o: SetOptions = {},
    external = false,
  ) {
    if (!external && !writable()) return false;
    try {
      state.report = report();
      state.source = "";
      const doc = parse(ed, input, o);
      if (doc.eq(ed.state.doc) && !o.resetHistory) return true;
      const { tr, selection } = ed.state;
      tr.replaceWith(0, ed.state.doc.content.size, doc.content);
      if ("reviewBase" in ed.state.doc.attrs)
        tr.setDocAttribute("reviewBase", doc.attrs.reviewBase ?? null);
      if (o.preserveSelection !== false) {
        const limit = (n: number) =>
          tr.doc.resolve(Math.min(n, tr.doc.content.size));
        tr.setSelection(
          TextSelection.between(limit(selection.from), limit(selection.to)),
        );
      }
      if (external || o.emitUpdate === false)
        tr.setMeta("externalValue", true).setMeta("preventUpdate", true);
      ed.view.dispatch(tr.setMeta("addToHistory", o.addToHistory ?? !external));
      if (!ed.state.doc.eq(doc)) return false;
      if (o.resetHistory)
        ed.view.updateState(
          EditorState.create({
            doc: ed.state.doc,
            selection: ed.state.selection,
            plugins: ed.state.plugins,
          }),
        );
      return true;
    } catch (e) {
      if (typeof input === "string") state.source = input;
      return fail(e);
    }
  }
  const dirty = (value: boolean) => {
    if (state.dirty !== value) {
      state.dirty = value;
      latest.current.onDirtyChange?.(value);
    }
  };
  const snap = () => {
    get();
    return snapshot(s, parts.current);
  };
  const updateDocument = (doc: unknown) => {
    if (!writable()) return false;
    try {
      const file = readDocument(
        "input.json",
        JSON.stringify(doc),
        get().schema,
        get("header").schema,
      );
      if (locked(file)) return false;
      replace(file);
      return true;
    } catch (e) {
      return fail(e);
    }
  };
  const layout = () => documentOptions(s).layout as DocumentLayout;
  const selected = () => {
    const { from, to } = active().state.selection;
    return { from, to };
  };
  const exec = (fn: (ed: Editor) => boolean) => {
    if (!writable()) return false;
    try {
      return fn(active());
    } catch (e) {
      return fail(e);
    }
  };
  const insert = (ed: Editor, value: JSONContent | JSONContent[]) => {
    const before = ed.state.doc;
    return (
      ed.chain().focus().insertContent(value).run() && !ed.state.doc.eq(before)
    );
  };
  const commands: AksaraDocRef = {
    getHTML: () => serialize(get().state.doc),
    exportHTML: () => api.getHTML(),
    getJSON: () => get().getJSON(),
    getText: () => get().getText(),
    getDocument: snap,
    exportJSON: snap,
    setDocument: updateDocument,
    setHTML: (v, o) => writable() && set(get(), v, o),
    setJSON: (v, o) => writable() && set(get(), v, o),
    clearContent: () => api.setHTML("<p></p>"),
    insertText: (text) => exec((e) => insert(e, { type: "text", text })),
    insertHTML: (html) =>
      exec((e) => {
        const doc = parse(e, html);
        return insert(
          e,
          doc.childCount === 1 &&
            doc.firstChild?.type.name === "paragraph" &&
            !Object.values(doc.firstChild.attrs).some(Boolean)
            ? doc.firstChild.content.toJSON()
            : doc.content.toJSON(),
        );
      }),
    insertBlock: (v) => api.insertContent(v),
    insertContent: (v) =>
      typeof v === "string"
        ? api.insertHTML(v)
        : exec((e) => {
            const json =
              v.type === "doc"
                ? v
                : {
                    type: "doc",
                    content: [
                      e.schema.nodes[v.type ?? ""]?.isInline
                        ? { type: "paragraph", content: [v] }
                        : v,
                    ],
                  };
            fromJSON(json, e.schema);
            return insert(e, v.type === "doc" ? (v.content ?? []) : v);
          }),
    insertPlaceholder: (name, block = false) =>
      exec((e) => {
        const [l, r] = delimiters(options),
          token = l + name + r;
        if (!isToken(token, options)) return false;
        return options.template?.enabled
          ? insert(e, {
              type: block ? "placeholderBlock" : "placeholder",
              attrs: { token },
            })
          : api.insertText(token);
      }),
    searchPlaceholders: (q = "") =>
      (options.template?.variables ?? []).filter((v) =>
        [v.name, v.label, v.category, v.description]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
      ),
    focus: () => ready() && active().commands.focus(),
    blur: () => ready() && active().commands.blur(),
    getSelection: selected,
    setSelection: (r) => ready() && active().commands.setTextSelection(r),
    getSelectedText: () => {
      const { from, to } = selected();
      return active().state.doc.textBetween(
        from,
        to,
        "\n",
        (n) => n.attrs.token ?? "",
      );
    },
    selectAll: () => ready() && active().commands.selectAll(),
    saveSelection: () => (state.selection = selected()),
    restoreSelection: () =>
      !!state.selection && api.setSelection(state.selection),
    undo: () => exec((e) => e.commands.undo()),
    redo: () => exec((e) => e.commands.redo()),
    canUndo: () => writable() && active().can().undo(),
    canRedo: () => writable() && active().can().redo(),
    isReady: ready,
    isDirty: () => state.dirty,
    markAsSaved: () => dirty(false),
    isFocused: () => ready() && active().isFocused,
    isEditable: writable,
    setEditable: (v) => {
      if (ready() && !props.readOnly) setEditable(v);
    },
    getWordCount: () => wordCount(get().state.doc),
    getCharacterCount: () => Array.from(api.getText()).length,
    getPageCount: () => s.pages,
    getLayout: () => structuredClone(layout()),
    getMargins: () => ({ ...s.margins }),
    setMargins: (m) => api.setLayout({ margins: { ...s.margins, ...m } }),
    setLayout: (v) => {
      if (!writable()) return false;
      try {
        const next = settings({ ...layout(), ...v }, {});
        workspace.update(documentOptions(next).layout);
        return true;
      } catch (e) {
        return fail(e);
      }
    },
    getOrientation: () => (s.landscape ? "landscape" : "portrait"),
    setOrientation: (v) => api.setLayout({ landscape: v === "landscape" }),
    getPageSize: () => ({ paper: s.paper, width: s.width, height: s.height }),
    setPageSize: (size) =>
      typeof size === "string"
        ? !!papers[size] &&
          api.setLayout({
            paper: size,
            width: papers[size][0],
            height: papers[size][1],
          })
        : api.setLayout({ ...size, paper: "Custom" }),
    getHeader: () => serialize(get("header").state.doc),
    getFooter: () => serialize(get("footer").state.doc),
    setHeader: (v) => writable() && set(get("header"), v),
    setFooter: (v) => writable() && set(get("footer"), v),
    getRunningParts: () => snap().runningParts as RunningData,
    setRunningParts: (v) =>
      updateDocument({
        ...snap(),
        runningParts: { ...api.getRunningParts(), ...v },
      }),
    getPrintHTML: async () => {
      get();
      return printable(parts.current, s);
    },
    print: async () => {
      await document.fonts.ready;
      get().view.dom.focus();
      window.print();
    },
    exportDOCX: async () => {
      const doc = snap();
      const { exportDocx } = await import("./word/exportDocx");
      return exportDocx(
        doc,
        s,
        doc.runningParts.header,
        doc.runningParts.footer,
      );
    },
    getEditor: () => get(),
    getCompatibilityReport: () => state.report,
    getUnsupportedFeatures: () => state.report.issues,
    analyzeHTML: (html) => prepare(html, options).report,
    validateDocument: () => {
      try {
        readDocument(
          "check.json",
          JSON.stringify(snap()),
          get().schema,
          get("header").schema,
        );
        return api.analyzeHTML(api.getHTML());
      } catch {
        return report([issue("invalid_document", "rejected")]);
      }
    },
    executeCommand: (name, ...args) =>
      exec((e) => {
        const action = options.ribbon?.customTabs
          ?.flatMap((t) => t.groups.flatMap((g) => g.commands))
          .find((c) => c.id === name);
        if (action && options.ribbon?.disabledCommands?.includes(action.label))
          return false;
        if (action?.onClick) {
          action.onClick({ editor: api });
          return true;
        }
        const commands = e.commands;
        if (
          !Object.hasOwn(commands, name) ||
          [
            "setContent",
            "insertContent",
            "insertContentAt",
            "command",
          ].includes(name)
        )
          return false;
        return Reflect.apply(
          commands[name as keyof typeof commands],
          commands,
          args,
        );
      }),
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    unsubscribe: (fn) => {
      listeners.delete(fn);
    },
  };
  Object.assign(api, commands);
  useImperativeHandle(props.ref, () => api, [api]);
  const previous = useRef("");
  useLayoutEffect(() => {
    state.live = true;
    if (!ready())
      return () => {
        state.live = false;
      };
    const editors = [get(), get("header"), get("footer")];
    const change = (i: number) => {
      dirty(true);
      if (i === 1) props.onHeaderChange?.(parts.current.header.exportPart());
      if (i === 2) props.onFooterChange?.(parts.current.footer.exportPart());
      props.onDocumentChange?.(snap());
      for (const fn of listeners) fn(api);
    };
    const updates = editors.map((e, i) => {
      const fn = () => change(i);
      const select = () => {
        if (e === active()) props.onSelectionChange?.(selected());
      };
      e.on("update", fn);
      e.on("selectionUpdate", select);
      return () => {
        e.off("update", fn);
        e.off("selectionUpdate", select);
      };
    });
    const signature = JSON.stringify([
      documentOptions(s),
      parts.current.header.independent,
      parts.current.footer.independent,
    ]);
    if (!previous.current) {
      previous.current = signature;
      props.onReady?.(api);
    } else if (previous.current !== signature) {
      props.onLayoutChange?.(api.getLayout());
      change(-1);
    }
    previous.current = signature;
    return () => {
      state.live = false;
      updates.forEach((fn) => fn());
    };
  });
  return {
    api,
    options,
    parts,
    locked,
    notice,
    setNotice,
    state,
    sync: (e: Editor, input: Content) => set(e, input, {}, true),
  };
}
export const Controls = createContext<ReturnType<typeof useControl>>(null!);
export const useControls = () => useContext(Controls);

const labels: Partial<Record<Feature, string[]>> = {
  fileMenu: ["File"],
  newDocument: ["New Document"],
  save: ["Save JSON", "Save document"],
  print: ["Print", "Print preview", "Export PDF"],
  openDocument: ["Open"],
  exportDocx: ["Export DOCX"],
  images: ["Pictures", "Picture", "Picture Format"],
  tables: ["Table", "Table Design", "Table Layout"],
  shapes: ["Shapes", "Shape Format"],
  attachments: ["Object", "Attachment"],
  video: ["Online Video", "Video"],
  review: ["Review"],
  mailMerge: ["Mailings"],
  spelling: ["Spelling", "Ejaan"],
  headerFooter: ["Header", "Footer", "Page Number", "Header & Footer"],
  pageLayout: ["Layout"],
  zoom: ["Zoom", "Zoom out", "Zoom in", "Reset zoom"],
};
export function hidden(p: Integration, label: string) {
  return !!(
    p.ribbon?.hiddenTabs?.includes(label) ||
    p.ribbon?.hiddenCommands?.includes(label) ||
    Object.entries(labels).some(
      ([k, l]) => p.features?.[k as Feature] === false && l.includes(label),
    )
  );
}
function Command({ action }: { action: Action }) {
  const { api, options } = useControls();
  if (hidden(options, action.label)) return null;
  return action.items ? (
    <details>
      <summary>{action.label}</summary>
      {action.items.map((c) => (
        <Command action={c} key={c.id} />
      ))}
    </details>
  ) : (
    <button
      type="button"
      disabled={options.ribbon?.disabledCommands?.includes(action.label)}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => action.onClick?.({ editor: api })}
    >
      {action.icon}
      {action.label}
    </button>
  );
}
export function IntegrationUI() {
  const { options, api, notice, setNotice, state } = useControls();
  const [source, setSource] = useState<string | null>(null);
  const [tab, select] = useState("");
  const [menu, context] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const ribbon = options.ribbon;
  useLayoutEffect(() => {
    const root = ref.current!.closest(".aksara-instance") as HTMLElement;

    if (
      !ribbon &&
      !options.features &&
      !root.querySelector(".ad-hidden,[data-ad-disabled]")
    )
      return;
    function update() {
      for (const el of root.querySelectorAll<HTMLElement>(
        "button,[role=group],input[type=range]",
      )) {
        const label =
          el.getAttribute("aria-label") ||
          el.title ||
          el.textContent?.trim() ||
          "";
        const hide =
          hidden(options, label) || ribbon?.hiddenGroups?.includes(label);
        el.classList.toggle("ad-hidden", !!hide);
        if (el instanceof window.HTMLButtonElement) {
          if (ribbon?.disabledCommands?.includes(label)) {
            el.dataset.adDisabled = "true";
            el.disabled = true;
          } else if (el.dataset.adDisabled) {
            delete el.dataset.adDisabled;
            el.disabled = false;
          }
        }
      }
    }
    const observer = new MutationObserver(update);
    update();
    observer.observe(root, { childList: true, subtree: true });
    const key = (e: KeyboardEvent) => {
      const combo = [
        e.ctrlKey || e.metaKey ? "Mod" : "",
        e.altKey ? "Alt" : "",
        e.shiftKey ? "Shift" : "",
        e.key,
      ]
        .filter(Boolean)
        .join("-");
      const action = ribbon?.customTabs
        ?.flatMap((t) => t.groups.flatMap((g) => g.commands))
        .find((c) => c.shortcut?.toLowerCase() === combo.toLowerCase());
      if (action && !ribbon?.disabledCommands?.includes(action.label)) {
        e.preventDefault();
        e.stopPropagation();
        action.onClick?.({ editor: api });
      }
    };
    root.addEventListener("keydown", key, true);
    const show = (e: MouseEvent) => {
      if (ribbon?.contextMenu) {
        e.preventDefault();
        context(true);
      }
    };
    root.addEventListener("contextmenu", show);
    return () => {
      observer.disconnect();
      root.removeEventListener("keydown", key, true);
      root.removeEventListener("contextmenu", show);
    };
  }, [options.features, ribbon, api]);
  function close() {
    setSource(null);
    setError("");
  }
  return (
    <div ref={ref} className="ad-integration">
      {options.features?.sourceCode && (
        <button type="button" onClick={() => {setSource(api.getHTML());setError("");}}>
          HTML source
        </button>
      )}
      {options.features?.placeholders &&
        api.searchPlaceholders().map((v) => (
          <button
            key={v.name}
            type="button"
            title={v.description}
            onClick={() => api.insertPlaceholder(v.name)}
          >
            {v.label ?? v.name}
          </button>
        ))}
      {ribbon?.customTabs?.map((t) => (
        <button
          type="button"
          aria-pressed={tab === t.id}
          key={t.id}
          onClick={() => select(tab === t.id ? "" : t.id)}
        >
          {t.label}
        </button>
      ))}
      {ribbon?.customTabs
        ?.find((t) => t.id === tab)
        ?.groups.map((g) => (
          <div role="group" aria-label={g.label} key={g.id}>
            {g.commands.map((c) => (
              <Command action={c} key={c.id} />
            ))}
          </div>
        ))}
      {menu && (
        <div onClick={() => context(false)}>
          {ribbon?.contextMenu?.map((c) => (
            <Command key={c.id} action={c} />
          ))}
          <button type="button">Close</button>
        </div>
      )}
      {notice && (
        <details>
          <summary>Compatibility ({notice.issues.length})</summary>
          {notice.issues.slice(0, 30).map((i, k) => (
            <div key={k}>
              {i.message} {i.element} {i.property ?? i.attribute} ({i.action})
            </div>
          ))}
          <button type="button" onClick={() => setNotice(undefined)}>
            Dismiss
          </button>
        </details>
      )}
      {source !== null && (
        <Dialog
          title="HTML source"
          close={close}
          action={api.isEditable() ? "Apply" : "Close"}
          submit={() => {
            if (!api.isEditable() || source === api.getHTML()) {
              state.source = "";
              return close();
            }
            const validation = api.analyzeHTML(source);
            if (
              validation.issues.some(
                (i) =>
                  i.code === "malformed_html" ||
                  i.code === "unclosed_section" ||
                  i.code === "unbalanced_section",
              )
            ) {
              setNotice(validation);
              const location=validation.issues.find(i=>i.location)?.location;
              setError(location?"Invalid source ("+location+")":"Invalid source");
              return;
            }
            if (!api.setHTML(source)) {
              setError("Import rejected or protected content changed");
              return;
            }
            close();
          }}
        >
          <textarea
            aria-label="HTML source"
            rows={16}
            style={{ width: "min(70vw,700px)", fontFamily: "monospace" }}
            readOnly={!api.isEditable()}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
          <button type="button" onClick={() => setSource(api.getHTML())}>
            Restore
          </button>
          {state.source && (
            <button type="button" onClick={() => setSource(state.source)}>
              Original source
            </button>
          )}
          <button
            type="button"
            onClick={() => setNotice(api.analyzeHTML(source))}
          >
            Validate
          </button>
          {notice?.issues.map((i, n) => (
            <div key={n}>
              {i.message} {i.property ?? i.element}
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </div>
  );
}
