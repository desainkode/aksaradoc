import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { draftStore, type Draft } from "./drafts";
import { documentOptions, snapshot } from "./documentFile";
import { useParts } from "./runningParts";
import { useWorkspace } from "./workspace";

type Store=ReturnType<typeof draftStore>;
export function useDrafts(scope:string|undefined,offerRecovery:boolean) {
  const parts=useParts();
  const {settings}=useWorkspace();
  const [enabled,setEnabled]=useState(false);
  const [state,setState]=useState("");
  const [available,setAvailable]=useState(false);
  const [drafts,setDrafts]=useState<Draft[]>([]);
  const session=useRef<{store:Store;key:string;on:boolean;dirty:boolean}|undefined>(undefined);
  const latest=useRef({settings,parts});
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const deadline=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const signature=JSON.stringify([documentOptions(settings),parts.header.independent,parts.footer.independent]);
  const last=useRef(signature);
  const ready=!!(parts.body && parts.header.editor && parts.footer.editor);
  function flush() {
    clearTimeout(timer.current);
    clearTimeout(deadline.current);
    deadline.current=undefined;
    const active=session.current;
    const {settings,parts}=latest.current;
    if(!active?.on || !active.dirty || !parts.body || !parts.header.editor || !parts.footer.editor) return;
    try {
      active.store.save(active.key,snapshot(settings,parts));
      active.dirty=false;
      setState("Saved locally");
    } catch { setState("AutoSave failed · Save JSON"); return false; }
  }
  function changed() {
    if(!session.current?.on) return;
    session.current.dirty=true;
    setState("Saving…");
    clearTimeout(timer.current);
    timer.current=setTimeout(flush,650);
    deadline.current??=setTimeout(flush,5000);
  }
  function refresh() {
    const active=session.current;
    if(!active) return;
    const list=active.store.list().filter(d=>d.key!==active.key);
    setDrafts(list);
    return list;
  }
  useLayoutEffect(()=>{
    setAvailable(false);
    setDrafts([]);
    setEnabled(false);
    if(!scope) return;
    try {
      const store=draftStore(window.localStorage,scope);
      const on=store.enabled();
      session.current={store,key:store.createKey(),on,dirty:false};
      setEnabled(on);
      setState(on?"AutoSave on":"AutoSave off");
      setAvailable(offerRecovery && !!refresh()?.length);
    } catch { setState("Storage unavailable"); }
    function hide(){if(document.hidden) flush();}
    window.addEventListener("pagehide",flush);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      window.removeEventListener("pagehide",flush);
      document.removeEventListener("visibilitychange",hide);
      flush();
      session.current=undefined;
    };
  },[scope]);
  useLayoutEffect(()=>{
    latest.current={settings,parts};
    if(last.current!==signature) {
      last.current=signature;
      changed();
    }
  });
  useEffect(()=>{
    if(!ready || !scope) return;
    const editors=[parts.body!,parts.header.editor!,parts.footer.editor!];
    editors.forEach(editor=>editor.on("update",changed));
    return ()=>{editors.forEach(editor=>editor.off("update",changed));};
  },[ready,scope,parts.body,parts.header.editor,parts.footer.editor]);
  function toggle() {
    const active=session.current;
    if(!active) return;
    try {
      active.store.toggle(!active.on);
      active.on=!active.on;
      setEnabled(active.on);
      if(active.on) changed();
      else {
        clearTimeout(timer.current);
        clearTimeout(deadline.current);
        deadline.current=undefined;
        active.dirty=false;
        setState("AutoSave off");
      }
    } catch { setState("Storage unavailable"); }
  }
  return {state,enabled,toggle,available,dismiss:()=>setAvailable(false),drafts,refresh,flush,
    load:(key:string)=>session.current!.store.load(key),
    remove:(key:string)=>{session.current!.store.remove(key);refresh();}};
}
