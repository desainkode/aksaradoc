import {hidden,useControls} from "../control";
import { useParts } from "../runningParts";
import { useLayoutEffect, useRef } from "react";
import { Menu } from "./dropdowns/Controls";
const mainTabs = ["File", "Home", "Insert", "Layout", "View"] as const;
const extras=["Review","Mailings"] as const;
export type Tab = typeof mainTabs[number] | typeof extras[number] | "Header & Footer" | "Table Design" | "Table Layout" | "Shape Format" | "Picture Format";
export const tabId=(id:string,tab:Tab)=>id+"-"+tab.replaceAll(" ","-");

interface Props {
  table?:boolean;
  shape?:boolean;
  picture?:boolean;
  id: string;
  activeTab: Tab;
  expanded: boolean;
  onChange: (tab: Tab) => void;
}

export function TabBar({ id, activeTab, onChange, expanded, table, shape, picture }: Props) {
  const {editing}=useParts();
  const {options}=useControls();
  const tabs:Tab[]=mainTabs.filter(t=>!hidden(options,t));
  if(table&&!hidden(options,"Table Layout")) tabs.push("Table Design","Table Layout");
  if(editing!=="body") tabs.push("Header & Footer");
  if(shape&&!hidden(options,"Shape Format")) tabs.push("Shape Format");
  if(picture&&!hidden(options,"Picture Format")) tabs.push("Picture Format");
  const extra=extras.find(name=>name===activeTab);
  const searchable=[...tabs,...extras].filter(t=>!hidden(options,t));
  const list=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const el=list.current!;
    const reveal=()=>{
      const selected=el.querySelector('[aria-selected="true"]');
      if(!selected) return;
      const box=el.getBoundingClientRect(),tab=selected.getBoundingClientRect();
      if(tab.left<box.left) el.scrollLeft+=tab.left-box.left;
      else if(tab.right>box.right) el.scrollLeft+=tab.right-box.right;
    };
    const observer=new ResizeObserver(reveal);
    observer.observe(el);
    reveal();
    return ()=>observer.disconnect();
  },[activeTab]);
  return (
    <div className="aksara-tabs flex shrink-0 items-end bg-primary px-2">
      <div ref={list} role="tablist" aria-label="Ribbon" className="flex items-end overflow-x-auto">
      {tabs.map((tab, i) => (
        <button key={tab} type="button" role="tab" aria-label={tab} id={tabId(id,tab)}
          aria-controls={id + "-panel"} aria-selected={tab === activeTab} aria-expanded={expanded && tab===activeTab}
          tabIndex={tab === activeTab || (extra && tab==="Home") ? 0 : -1}
          data-context={tab==="Header & Footer" || tab.startsWith("Table ") || tab==="Shape Format" || tab==="Picture Format"}
          className="px-4 whitespace-nowrap text-sm text-white hover:bg-primary-hover aria-expanded:bg-ribbon aria-expanded:text-primary"
          onClick={() => onChange(tab)}
          onKeyDown={event => {
            const next = {
              ArrowLeft: (i + tabs.length - 1) % tabs.length,
              ArrowRight: (i + 1) % tabs.length,
              Home: 0, End: tabs.length - 1,
            }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            onChange(tabs[next]);
            document.getElementById(tabId(id,tabs[next]))?.focus();
          }}
        >{tab==="Header & Footer" && <small>Header & Footer Tools</small>}
        {tab==="Picture Format" && <small>Picture Tools</small>}
        {tab==="Shape Format" && <small>Drawing Tools</small>}
        {tab.startsWith("Table ") && <small>{tab==="Table Design"?"Table Tools":"\u00a0"}</small>}{tab}</button>
      ))}
      </div>
      <Menu label="More" icon={extra||"More"}>
        {extras.filter(t=>!hidden(options,t)).map(name=><button key={name} id={tabId(id,name)} type="button" aria-label={name}
          aria-pressed={activeTab===name} onClick={()=>onChange(name)}>{name}</button>)}
      </Menu>
      <input
        type="search"
        aria-label="Find a ribbon tab"
        placeholder="Tell me what you want to do"
        className="hidden sm:block ml-auto mr-3 rounded px-2 text-xs w-56"
        list={id + "-tabs"}
        onChange={event => {
          const match = searchable.find(tab => tab.toLowerCase() === event.target.value.trim().toLowerCase());
          if (match) onChange(match);
        }}
      />
      <datalist id={id + "-tabs"}>
        {searchable.map(tab => <option key={tab} value={tab} />)}
      </datalist>
    </div>
  );
}



