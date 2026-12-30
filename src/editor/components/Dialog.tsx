import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({ title, children, close, submit, action = "Insert" }: {
  title: string; children: ReactNode; close: () => void; submit: (data: FormData) => void; action?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} className="doc-dialog" onCancel={close}
    onKeyDown={event => event.stopPropagation()}>
    <form onSubmit={e => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <header>{title}<button type="button" aria-label="Close" onClick={close}><X /></button></header>
      <section>{children}</section>
      <footer><button type="button" onClick={close}>Cancel</button><button type="submit">{action}</button></footer>
    </form>
  </dialog>;
}
