import { OutlineFilters } from "./components/OutlineFilters";
import { FontStyle, Scripts, ParagraphFormat, PastePreference } from "./formatting";
import { RunningParts, useRunningParts } from "./runningParts";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useRibbon } from "./useRibbon";
import { TableTools, useTableState } from "./tableTools";
import { useEditorState } from "@tiptap/react";
import { isInTable } from "@tiptap/pm/tables";
import { DocumentActions } from "./components/DocumentActions";
import { createDocument, useEditor, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TitleBar } from "./components/TitleBar";
import { TabBar, type Tab } from "./components/TabBar";
import { RibbonToolbar } from "./components/RibbonToolbar";

import { documentNodes } from "./documentNodes";
import { Workspace, useSettings } from "./workspace";
import { Pane, Preview } from "./components/WorkspacePane";
import { PageSheet } from "./components/PageSheet";
import { StatusBar } from "./components/StatusBar";
import { Pagination } from "./pagination";
import { Spelling } from "./spelling";
import { ReviewExtension } from "./review";
import { ReviewPane } from "./components/Review";
import { NotesPane } from "./components/Notes";
import { NodeSelection } from "@tiptap/pm/state";
import { SearchExtension } from "./search";
import { SearchPane } from "./components/SearchPane";
import { SpellingPane } from "./components/SpellingPane";
import type { OpenDocument } from "./documentFile";

export interface AksaraDocContent {
  html:string;
  json:JSONContent;
}
export interface AksaraDocProps {
  value?:string | JSONContent;
  defaultContent?:string | JSONContent;
  documentTitle?:string;
  onTitleChange?:(title:string)=>void;
  readOnly?:boolean;
  className?:string;
  style?:CSSProperties;
  initialContent?: string | JSONContent;
  initialTitle?: string;
  autoSaveKey?: string;
  height?: string | number;
  onChange?: (content:AksaraDocContent) => void;
  onSave?: (content:AksaraDocContent) => void;
}

export function AksaraDoc(props:AksaraDocProps = {}) {
  const [session,setSession]=useState<{id:number;file?:OpenDocument}>({id:0});
  function replace(file:OpenDocument) {
    setSession(previous=>({id:previous.id+1,file}));
    props.onTitleChange?.(file.title);
  }
  // New files get fresh editor instances and independent undo histories.
  return <DocumentSession key={session.id} {...props} file={session.file} replace={replace}/>;
}

function DocumentSession({value,defaultContent,documentTitle,onTitleChange,readOnly=false,className,style,
  initialContent,initialTitle,height,onChange,onSave,file,replace,autoSaveKey}:
  AksaraDocProps & {file?:OpenDocument;replace:(file:OpenDocument)=>void}) {
  const id = useId();
  const {shell,mode,tab,activate,toggle,setTab}=useRibbon();
  const tools=useTableState();
  const workspace = useSettings(file?.title ?? documentTitle ?? initialTitle,file?.settings,readOnly,onTitleChange);
  const { settings: s } = workspace;
  const previousTitle=useRef(documentTitle);
  useLayoutEffect(()=>{
    if(documentTitle!==undefined && previousTitle.current!==documentTitle) workspace.syncTitle(documentTitle);
    previousTitle.current=documentTitle;
  },[documentTitle]);
  const editor = useEditor({
    immediatelyRender:false,
    injectCSS:false,
    editable:!readOnly,
    content:file?.body ?? value ?? defaultContent ?? initialContent,
    onCreate:({editor})=>{
      if(file) onChange?.({html:editor.getHTML(),json:editor.getJSON()});
    },
    onUpdate:({editor,transaction})=>{
      if(!transaction.getMeta("externalValue")) onChange?.({html:editor.getHTML(),json:editor.getJSON()});
    },
    extensions: [StarterKit.configure({link:{openOnClick:false}}), ...documentNodes, FontStyle, ...Scripts, ParagraphFormat, PastePreference, Pagination, Spelling, SearchExtension, ReviewExtension],
    editorProps: {
      handleClick(view, _pos, event) {
        const marker=(event.target as HTMLElement).closest<HTMLElement>("[data-note-pos]");
        if(marker) {
          const pos=Number(marker.dataset.notePos);
          if(view.state.doc.nodeAt(pos)?.type.name==="noteReference") {
            view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc,pos)));
            workspace.update({pane:"notes"});
            return true;
          }
        }
        const link = (event.target as HTMLElement).closest("a");
        if (!link || link.hasAttribute("download")) return false;
        const href = link.getAttribute("href") || "";
        if (href.startsWith("#doc-")) {
          const target = Array.from(view.dom.querySelectorAll("[data-bookmark]")).find(el => el.id === href.slice(1));
          target?.scrollIntoView({block:"center",inline:"nearest"});
          event.preventDefault();
          return true;
        }
        if ((event.ctrlKey || event.metaKey) && /^https?:\/\//i.test(href)) {
          event.preventDefault();
          window.open(href, "_blank", "noopener,noreferrer");
          return true;
        }
        return false;
      },
      attributes: {
        role: "textbox",
        "aria-label": "Isi dokumen",
        "aria-multiline": "true",
        class: "aksara-body min-h-full outline-none break-words",
      },
    },
  });

  const lastValue=useRef(value);
  useLayoutEffect(()=>{
    if(!editor || editor.isDestroyed || lastValue.current===value) return;
    lastValue.current=value;
    if(value===undefined || (typeof value==="string" && editor.getHTML()===value)) return;
    const next=createDocument(value,editor.schema);
    if(next.eq(editor.state.doc)) return;
    const tr=editor.state.tr.replaceWith(0,editor.state.doc.content.size,next.content);
    tr.setDocAttribute("reviewBase",next.attrs.reviewBase??null);
    editor.view.dispatch(tr.setMeta("externalValue",true).setMeta("addToHistory",false));
  },[editor,value]);
  const parts = useRunningParts(editor,workspace,activate,file);
  const table=!!useEditorState({editor:parts.active,selector:({editor})=>!!editor && isInTable(editor.state)});
  const shape=!!useEditorState({editor:parts.active,selector:({editor})=>{
    const sel=editor?.state.selection;
    return sel instanceof NodeSelection && sel.node.type.name==="shape";
  }});
  const activeTab=(!table && tab.startsWith("Table ")) || (!shape && tab==="Shape Format")?"Home":tab;
  useLayoutEffect(()=>{if(shape && !readOnly && s.mode!=="Read Mode") setTab("Shape Format");},[shape]);
  useLayoutEffect(()=>{
    if(!table || readOnly || s.mode==="Read Mode") tools.setMode("");
    if(activeTab!==tab) setTab("Home");
  },[table,tab,readOnly,s.mode,shape]);
  return <TableTools.Provider value={tools}><Workspace.Provider value={workspace}><RunningParts.Provider value={parts}>
    <DocumentActions id={id} onSave={onSave} replace={replace} autoSaveKey={readOnly?undefined:autoSaveKey}
      offerRecovery={!file} className={className} style={{height,...style}}>
    <div ref={shell} className="aksara-shell" data-context={shape || table || parts.editing!=="body"} data-table-grid={tools.grid} onKeyDownCapture={event=>{
      const target=event.target as HTMLElement;
      const key=event.key.toLowerCase();
      if(key==="escape" && tools.mode) tools.setMode("");
      if((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && (key==="f" || key==="h") &&
        !target.closest("dialog,[popover]") && parts.active) {
        event.preventDefault();
        event.stopPropagation();
        const pane=key==="f"?"find":"replace";
        if(s.pane===pane) {
          const input=event.currentTarget.querySelector<HTMLInputElement>("[data-search-pane] input");
          input?.focus();
          input?.select();
        } else workspace.update({pane});
        return;
      }
      if(event.key==="Escape" && (s.pane==="find" || s.pane==="replace") && !target.closest("dialog,[popover],[data-search-pane]")) {
        event.preventDefault();
        workspace.update({pane:""});
        return;
      }
      if(target.closest("[data-search-pane]")) return;
      if(event.key==="Escape" && parts.editing!=="body" && !event.defaultPrevented &&
        !(event.target as HTMLElement).closest("dialog,[popover]") && !event.currentTarget.querySelector(":popover-open")) {
        event.preventDefault();
        event.stopPropagation();
        parts.go("body");
      }
    }} style={{
      "--outline-dashed": "url(#" + id + "dashed)",
      "--outline-dotted": "url(#" + id + "dotted)",
    } as React.CSSProperties}>
      <OutlineFilters id={id} />
      <TitleBar />
      <TabBar id={id} table={table} shape={shape} activeTab={activeTab} onChange={activate} expanded={mode!=="collapsed"}/>
      <RibbonToolbar id={id} activeTab={activeTab} editor={parts.active} mode={mode} toggle={toggle}
        locked={(readOnly || s.mode==="Read Mode") && activeTab!=="View" && activeTab!=="File"}/>
      <div className="flex flex-1 min-h-0">
        {s.pane && editor && (s.pane==="find" || s.pane==="replace" ?
          parts.active && <SearchPane editor={parts.active} key={parts.editing}/> :
          s.pane==="review" ? <ReviewPane editor={editor}/> :
          s.pane==="notes" ? <NotesPane editor={editor}/> :
          s.pane==="spelling" ? <SpellingPane editor={editor}/> : <Pane editor={s.pane==="objects"?parts.active??editor:editor} key={s.pane+parts.editing}/>)}
        <div className={s.split==="columns" ? "flex flex-1 min-w-0" : "flex flex-col flex-1 min-w-0"}>
          <PageSheet editor={editor} />
          {s.split && editor && <Preview editor={editor}/>}
        </div>
      </div>
      <StatusBar editor={editor} />
    </div>
    </DocumentActions>
  </RunningParts.Provider></Workspace.Provider></TableTools.Provider>;
};









