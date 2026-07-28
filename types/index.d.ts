import type { ReactElement, CSSProperties } from "react";

export interface DocumentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  text?: string;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: DocumentNode[];
}
export interface SavedDocument extends DocumentNode {
  title: string;
  layout: Record<string, unknown>;
  runningParts: Record<string, unknown>;
}
export interface AksaraDocContent {
  html: string;
  json: DocumentNode;
}
import type {Integration} from "./integration";
export * from "./integration";
export interface AksaraDocProps extends Integration {
  value?: string | DocumentNode;
  defaultContent?: string | DocumentNode;
  documentTitle?: string;
  onTitleChange?: (title: string) => void;
  readOnly?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Initial body as HTML or TipTap JSON. Read only on mount. */
  initialContent?: string | DocumentNode;
  initialTitle?: string;
  /** Enable local draft recovery. Use a stable, distinct key for each workspace. */
  autoSaveKey?: string;
  height?: number | string;
  /** Changes to the body only. */
  onChange?: (content: AksaraDocContent) => void;
  /** Overrides the JSON download when the user chooses Save. */
  onSave?: (content: AksaraDocContent & { json: SavedDocument }) => void;
}
export declare function AksaraDoc(props: AksaraDocProps): ReactElement;
