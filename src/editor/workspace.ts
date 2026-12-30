import { createContext, useContext, useState } from "react";
import { presetMargins, type Margins as SettingsMargins } from "./pageSettings";

export const papers: Record<string, number[]> = {
  A4: [21,29.7], A3: [29.7,42], A5: [14.8,21], Letter: [21.59,27.94], Legal: [21.59,35.56], B5: [17.6,25],
};
export const modes = ["Read Mode","Print Layout","Web Layout","Outline","Draft"];
export const defaults = {
  title: "Document1", paper: "A4", width: 21, height: 29.7, landscape: false, margins: presetMargins("Normal"),
  lastMargins: null as SettingsMargins | null, gutter: 0, gutterSide: "Left", mirrored: false, vertical: "Top", section: "Continuous",
  sectionStarts: [] as number[], number: "None", headerEdge: 1.25, footerEdge: 1.25, differentFirst: false,
  differentEven: false, source: "Default tray", columns: 1, columnGap: 1, columnStyle: "One",
  lines: false, hyphen: false, mode: "Print Layout", movement: "Vertical", grid: false, ruler: true,
  pane: "", zoom: 100, fit: "", split: "", sync: false, page: 1, pages: 1,
};
export type Settings = typeof defaults;
export function useSettings(initialTitle?:string, initial?:Partial<Settings>,readOnly=false,onTitleChange?:(title:string)=>void) {
  const [settings, set] = useState({...defaults,...initial,title:initialTitle?.trim()||defaults.title});
  function update(change: Partial<Settings>) {
    if(change.title!==undefined && change.title!==settings.title) onTitleChange?.(change.title);
    set(previous => ({ ...previous, ...change }));
  }
  function syncTitle(title:string) { set(previous=>({...previous,title})); }
  return { settings, update, readOnly, syncTitle };
}
export const Workspace = createContext<ReturnType<typeof useSettings>>(null!);
export const useWorkspace = () => useContext(Workspace);

export function dimensions(s: Settings) {
  const [width, height] = s.landscape ? [s.height,s.width] : [s.width,s.height];
  const margins = { ...s.margins };
  if (s.gutterSide === "Top") margins.top += s.gutter;
  else margins.left += s.gutter;
  return { width, height, margins };
}
export function validSize(s: Settings) {
  const { width, height, margins: m } = dimensions(s);
  return Number.isInteger(s.columns) && s.columns>=1 && s.columns<=6 && s.columnGap>=0 &&
    Math.min(...Object.values(s.margins),s.gutter,s.headerEdge,s.footerEdge)>=0 &&
    width>=3 && height>=3 && width<=100 && height<=100 && width - m.left - m.right - (s.columns - 1) * s.columnGap >= s.columns && height - m.top - m.bottom >= 2;
}




