import { createRoot } from "react-dom/client";
import { AksaraDoc, type AksaraDocProps } from "./editor/AksaraDoc";
import "./index.css";

export function mount(container: HTMLElement, props: AksaraDocProps = {}) {
  const root = createRoot(container);
  root.render(<AksaraDoc {...props} />);
  return { unmount: () => root.unmount() };
}
