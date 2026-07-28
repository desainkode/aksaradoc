import {createRef} from "react";
import type {AksaraDocRef,StandaloneInstance} from "../types/integration";
import { createRoot } from "react-dom/client";
import { AksaraDoc, type AksaraDocProps } from "./editor/AksaraDoc";
import "./index.css";

export function mount(container: HTMLElement, props: AksaraDocProps = {}) {
  const root = createRoot(container);
  const ref=createRef<AksaraDocRef>();
  root.render(<AksaraDoc {...props} ref={ref} />);
  let closed=false;
  return new Proxy<{unmount():void}>({unmount(){if(!closed)root.unmount();closed=true}},{
    get(target,key){
      if(key==="unmount")return target.unmount;
      if(typeof key!=="string"||key==="then")return;
      return (...args:unknown[])=>{
        const api=ref.current;
        if(!api?.isReady()){if(key==="isReady")return false;throw Error("Editor is not ready")}
        const method=api[key as keyof AksaraDocRef];
        if(typeof method!=="function")throw Error("Unknown method");
        return Reflect.apply(method,api,args);
      };
    }
  }) as StandaloneInstance;
}
