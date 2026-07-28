import {extend} from "./extensions";
import type {Integration} from "../../types/integration";
import { SearchExtension, searchKey } from "./search";
import { createContext, useContext, useLayoutEffect, useRef, useState } from "react";
import { Node, useEditor, type Editor } from "@tiptap/react";
import { EditorState } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { FontStyle, ParagraphFormat, Scripts, PastePreference } from "./formatting";
import { documentNodes } from "./documentNodes";
import type { Settings, useSettings } from "./workspace";
import type { Tab } from "./components/TabBar";
import type { OpenDocument, SavedPart } from "./documentFile";

export type Part = "header" | "footer";
export type Section = Part | "body";

const field = Node.create({
  name: "pageField", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ field: { default: "page" } }),
  parseHTML: () => [{ tag: "span[field]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", HTMLAttributes],
});

const alignmentTab = Node.create({
  name: "alignmentTab", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ align: { default:"Right" } }),
  parseHTML: () => [{ tag:"span[data-stop]", getAttrs:el=>({align:el.getAttribute("data-stop")}) }],
  renderHTML: ({node}) => ["span",{"data-stop":node.attrs.align}],
});

function variant(s: Settings, page: number) {
  const section = s.sectionStarts.filter(start => start <= page).length;
  const first = s.sectionStarts[section - 1] ?? 1;
  const type = s.differentFirst && page === first ? "first"
    : s.differentEven && page % 2 === 0 ? "even" : "default";
  return { section, type };
}

export function partKey(s:Settings,n:number,starts:number[],independent:string[]) {
  let { section, type } = variant({...s,sectionStarts:starts}, n);
  while (section && !independent.includes(section + "/" + type)) section--;
  return section + "/" + type;
}

function usePart(part: Part, s: Settings, page: number, editing: Section, options:Integration, initial?:SavedPart) {
  const [independent, setIndependent] = useState<string[]>(initial?.independent ?? []);
  const states = useRef(new Map<string, EditorState>());
  const [, refresh] = useState(0);
  function keyFor(n: number, starts=s.sectionStarts) {
    return partKey(s,n,starts,independent);
  }
  const key = keyFor(page);
  const current = useRef(key);
  const editor = useEditor({
    injectCSS:false,
    content:initial?.documents[current.current],
    extensions: extend([StarterKit.configure({trailingNode:false,link:{openOnClick:false}}), ...documentNodes.filter(n=>!["pageBreak","tableOfContents","noteReference"].includes(n.name)),
      FontStyle, ParagraphFormat, ...Scripts, PastePreference, field, alignmentTab, SearchExtension],options),
    immediatelyRender:false,
    editable: false,
    editorProps: { attributes: { role:"textbox", "aria-label":part==="header"?"Header":"Footer",
      "aria-multiline":"true", class:"running-text outline-none" } },
    onUpdate({editor}) {
      states.current.set(current.current, editor.state);
      refresh(n=>n+1);
    },
  });

  useLayoutEffect(()=>{
    if (!editor || !initial) return;
    for (const [name,json] of Object.entries(initial.documents)) {
      if (name !== current.current && !states.current.has(name)) {
        states.current.set(name,EditorState.create({doc:editor.schema.nodeFromJSON(json),plugins:editor.state.plugins}));
      }
    }
    refresh(n=>n+1);
  },[editor,initial]);

  // Swap the complete state, including undo history, when a page uses another variant.
  useLayoutEffect(()=>{
    if (!editor || editor.isDestroyed) return;
    if (current.current !== key) {
      states.current.set(current.current,editor.state);
      current.current=key;
      const saved=states.current.get(key);
      const next=saved ? saved.reconfigure({plugins:editor.state.plugins})
        : EditorState.create({schema:editor.schema,plugins:editor.state.plugins});
      editor.view.updateState(next);
      editor.view.dispatch(next.tr.setMeta(searchKey,{clear:true}).setMeta("addToHistory",false));
      refresh(n=>n+1);
    }
    editor.setEditable(editing===part,false);
  },[key,editor,editing,part]);

  const {section,type}=variant(s,page);
  const ownKey=section+"/"+type;
  const linked=section>0 && !independent.includes(ownKey);
  function toggleLink() {
    if (!section || !editor) return;
    if (linked) {
      if (!states.current.has(ownKey)) states.current.set(ownKey,EditorState.create({
        doc:editor.state.doc,plugins:editor.state.plugins,
      }));
      setIndependent([...independent,ownKey]);
    } else setIndependent(independent.filter(k=>k!==ownKey));
  }
  function content(n:number, starts=s.sectionStarts) {
    const k=keyFor(n,starts);
    return k===current.current ? editor?.state.doc : states.current.get(k)?.doc;
  }
  function exportPart() {
    const docs = new Map(states.current);
    if(editor) docs.set(current.current,editor.state);
    return { independent, documents:Object.fromEntries(Array.from(docs,([k,state])=>[k,state.doc.toJSON()])) };
  }
  return { editor, key, linked, independent, toggleLink, content, exportPart };
}

export function useRunningParts(body:Editor|null, workspace:ReturnType<typeof useSettings>, tab:(t:Tab)=>void, options:Integration,file?:OpenDocument) {
  const {settings:s,update,readOnly}=workspace;
  const [target,select]=useState<{part:Section;page:number}>({part:"body",page:1});
  const editing=readOnly?"body":target.part;
  const page=editing==="body"?s.page:Math.min(target.page,s.pages);
  const header=usePart("header",s,page,editing,options,file?.header);
  const footer=usePart("footer",s,page,editing,options,file?.footer);
  const active=editing==="body"?body:editing==="header"?header.editor:footer.editor;
  const [showBody,setShowBody]=useState(true);
  function go(part:Section,n=page) {
    if (part!=="body" && (readOnly || s.mode==="Read Mode")) return;
    if(part!=="body" && s.mode!=="Print Layout") update({mode:"Print Layout"});
    select({part,page:Math.min(s.pages,Math.max(1,n))});
    tab(part==="body"?"Home":"Header & Footer");
  }
  const first=useRef(true);
  useLayoutEffect(()=>{
    if(body && !body.isDestroyed) body.setEditable(!readOnly && editing==="body" && s.mode!=="Read Mode",false);
    if(target.part!=="body" && (readOnly || s.mode!=="Print Layout")) {
      select({part:"body",page}); tab("View");
    }
  },[body,editing,s.mode,readOnly]);
  useLayoutEffect(()=>{
    if(first.current) {first.current=false;return;}
    if(!active || active.isDestroyed || s.mode==="Read Mode") return;
    const frame=requestAnimationFrame(()=>{
      if(active.isDestroyed || !active.view.dom.isConnected) return;
      active.commands.focus(undefined,{scrollIntoView:false});
      if(editing!=="body") active.view.dom.scrollIntoView({block:"nearest",inline:"nearest"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[target,active,editing==="body"?"":header.key,editing==="body"?"":footer.key]);
  return {body,header,footer,active,editing,page,go,showBody,setShowBody,variant:variant(s,page)};
}

export const RunningParts=createContext<ReturnType<typeof useRunningParts>>(null!);
export const useParts=()=>useContext(RunningParts);




