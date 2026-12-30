import { getText, getTextSerializersFromSchema } from "@tiptap/react";
import type { Node, Schema } from "@tiptap/pm/model";

// ProseMirror reuses unchanged nodes. Count a whole text block together so
// formatting inside a word never creates a second word. Weak keys let retired
// documents and undo history be collected with their cached counts.
const counts=new WeakMap<Node,number>();
const serializers=new WeakMap<Schema,ReturnType<typeof getTextSerializersFromSchema>>();
export function wordCount(node:Node):number {
  const cached=counts.get(node);
  if(cached!==undefined) return cached;
  let count=0;
  if(node.isTextblock) {
    const schema=node.type.schema;
    let textSerializers=serializers.get(schema);
    if(!textSerializers) {
      textSerializers=getTextSerializersFromSchema(schema);
      serializers.set(schema,textSerializers);
    }
    count=getText(node,{textSerializers}).match(/\S+/g)?.length??0;
  } else {
    node.forEach(child=>{count+=wordCount(child);});
  }
  counts.set(node,count);
  return count;
}
