import type { Editor, AnyExtension, JSONContent } from "@tiptap/core";
import type { ReactNode, Ref } from "react";
import type { SavedDocument } from "./index";
export type Mode = "strict" | "preserve" | "permissive";
export interface CompatibilityIssue {
  code: string;
  severity: "warning" | "error" | "info";
  message: string;
  element?: string;
  attribute?: string;
  property?: string;
  location?: string;
  action: "removed" | "normalized" | "rejected" | "preserved" | "fallback";
}
export interface CompatibilityReport {
  supported: boolean;
  issues: CompatibilityIssue[];
  summary: {
    errors: number;
    warnings: number;
    removed: number;
    preserved: number;
    normalized: number;
  };
}
export interface Variable {
  name: string;
  label?: string;
  category?: string;
  description?: string;
}
export interface Protection {
  id: string;
  editable?: boolean;
  removable?: boolean;
  movable?: boolean;
  selectable?: boolean;
  copyable?: boolean;
  replaceable?: boolean;
}
export interface ImportOptions {
  allowedAttributes?: Record<string, string[]>;
  allowedClasses?: string[];
  template?: {
    enabled: boolean;
    delimiters?: [string, string];
    protectVariables?: boolean;
    variables?: Variable[];
    preserveSections?: boolean;
  };
  compatibility?: { mode?: Mode; showWarnings?: boolean };
  resources?: {
    remoteImages?: boolean;
    embeddedImages?: boolean;
    allowedOrigins?: string[];
    allowedProtocols?: string[];
    maxResourceSize?: number;
    maxDocumentSize?: number;
    maxDepth?: number;
    maxRows?: number;
    maxColumns?: number;
  };
  protectedContent?: Protection[];
  extensions?: AnyExtension[];
  overrideExtensions?: string[];
  extensionOptions?: Record<string, Record<string, unknown>>;
  /** Original untrusted text. Display in a textarea only. */
  onSourceFallback?: (source: string) => void;
  onImportWarning?: (report: CompatibilityReport) => void;
  onError?: (error: Error) => void;
}
export type Feature =
  | "fileMenu"
  | "newDocument"
  | "openDocument"
  | "save"
  | "print"
  | "importDocx"
  | "exportDocx"
  | "images"
  | "tables"
  | "shapes"
  | "attachments"
  | "video"
  | "spelling"
  | "review"
  | "mailMerge"
  | "headerFooter"
  | "pageLayout"
  | "sourceCode"
  | "placeholders"
  | "statusBar"
  | "ruler"
  | "zoom";
export type Action = {
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  items?: Action[];
  onClick?: (ctx: { editor: AksaraDocRef }) => void;
};
export interface RibbonOptions {
  hiddenTabs?: string[];
  hiddenGroups?: string[];
  hiddenCommands?: string[];
  disabledCommands?: string[];
  customTabs?: {
    id: string;
    label: string;
    groups: { id: string; label: string; commands: Action[] }[];
  }[];
  contextMenu?: Action[];
}
export interface SelectionRange {
  from: number;
  to: number;
}
export interface SetOptions {
  emitUpdate?: boolean;
  preserveSelection?: boolean;
  addToHistory?: boolean;
  resetHistory?: boolean;
  mode?: Mode;
}
export type Content = string | JSONContent;
export type Margins = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};
export interface DocumentLayout {
  paper: string;
  width: number;
  height: number;
  landscape: boolean;
  margins: Margins;
  columns: number;
  columnGap: number;
  columnStyle: string;
  gutter: number;
  gutterSide: string;
  mirrored: boolean;
  vertical: string;
  hyphen: boolean;
  lines: boolean;
  section: string;
  source: string;
}
export type SavedPart = {
  independent: string[];
  documents: Record<string, JSONContent>;
};
export interface RunningData {
  header: SavedPart;
  footer: SavedPart;
  number: string;
  headerEdge: number;
  footerEdge: number;
  differentFirst: boolean;
  differentEven: boolean;
}
export interface Integration extends ImportOptions {
  ref?: Ref<AksaraDocRef>;
  features?: Partial<Record<Feature, boolean>>;
  ribbon?: RibbonOptions;
  onReady?: (api: AksaraDocRef) => void;
  onDocumentChange?: (doc: SavedDocument) => void;
  onLayoutChange?: (layout: DocumentLayout) => void;
  onHeaderChange?: (part: SavedPart) => void;
  onFooterChange?: (part: SavedPart) => void;
  onSelectionChange?: (selection: SelectionRange) => void;
  onDirtyChange?: (dirty: boolean) => void;
}
export type Listener = (api: AksaraDocRef) => void;
export interface AksaraDocRef {
  getHTML(): string;
  exportHTML(): string;
  getJSON(): JSONContent;
  exportJSON(): SavedDocument;
  getText(): string;
  getDocument(): SavedDocument;
  setDocument(doc: SavedDocument): boolean;
  setHTML(html: string, options?: SetOptions): boolean;
  setJSON(json: JSONContent, options?: SetOptions): boolean;
  clearContent(): boolean;
  insertText(value: string): boolean;
  insertHTML(html: string): boolean;
  insertContent(content: Content): boolean;
  insertBlock(block: JSONContent): boolean;
  insertPlaceholder(name: string, block?: boolean): boolean;
  searchPlaceholders(query?: string): Variable[];
  focus(): boolean;
  blur(): boolean;
  getSelection(): SelectionRange;
  setSelection(range: SelectionRange): boolean;
  getSelectedText(): string;
  selectAll(): boolean;
  saveSelection(): SelectionRange;
  restoreSelection(): boolean;
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  canRedo(): boolean;
  isDirty(): boolean;
  markAsSaved(): void;
  isReady(): boolean;
  isFocused(): boolean;
  isEditable(): boolean;
  setEditable(value: boolean): void;
  getWordCount(): number;
  getCharacterCount(): number;
  getPageCount(): number;
  getLayout(): DocumentLayout;
  setLayout(layout: Partial<DocumentLayout>): boolean;
  getMargins(): Margins;
  setMargins(value: Partial<Margins>): boolean;
  getOrientation(): "portrait" | "landscape";
  setOrientation(value: "portrait" | "landscape"): boolean;
  getPageSize(): { paper: string; width: number; height: number };
  setPageSize(size: string | { width: number; height: number }): boolean;
  getHeader(): string;
  getFooter(): string;
  setHeader(value: Content): boolean;
  setFooter(value: Content): boolean;
  getRunningParts(): RunningData;
  setRunningParts(parts: Partial<RunningData>): boolean;
  print(): Promise<void>;
  getPrintHTML(): Promise<string>;
  exportDOCX(): Promise<{ data: ArrayBuffer; warnings: string[] }>;
  analyzeHTML(html: string): CompatibilityReport;
  validateDocument(): CompatibilityReport;
  getCompatibilityReport(): CompatibilityReport;
  getUnsupportedFeatures(): CompatibilityIssue[];
  getEditor(): Editor;
  executeCommand(name: string, ...args: unknown[]): boolean;
  subscribe(fn: Listener): () => void;
  unsubscribe(fn: Listener): void;
}
export interface StandaloneInstance extends AksaraDocRef {
  unmount(): void;
}
