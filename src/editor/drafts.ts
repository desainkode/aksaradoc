export type Draft={key:string;title:string;time:number};

export function draftStore(storage:Storage,scope:string) {
  const prefix="aksaradoc:v1:"+encodeURIComponent(scope)+":";
  const preference=prefix+"enabled";
  const files=prefix+"file:";
  function read(key:string) {
    if(!key.startsWith(files)) throw new Error("Unknown draft");
    const value=JSON.parse(storage.getItem(key)??"null");
    if(!value || !Number.isFinite(value.time) || typeof value.document?.title!=="string")
      throw new Error("Invalid draft");
    return value;
  }
  return {
    enabled:()=>storage.getItem(preference)!=="off",
    toggle:(on:boolean)=>storage.setItem(preference,on?"on":"off"),
    createKey:()=>files+Date.now()+"-"+Math.random().toString(36).slice(2),
    save(key:string,document:object) {
      if(!key.startsWith(files)) throw new Error("Unknown draft");
      storage.setItem(key,JSON.stringify({time:Date.now(),document}));
    },
    load:(key:string)=>JSON.stringify(read(key).document),
    remove(key:string) {
      if(key.startsWith(files)) storage.removeItem(key);
    },
    list():Draft[] {
      const items:Draft[]=[];
      for(let i=0;i<storage.length;i++) {
        const key=storage.key(i);
        if(!key?.startsWith(files)) continue;
        try {
          const {document,time}=read(key);
          items.push({key,time,title:document.title});
        } catch {
          items.push({key,time:0,title:"Unreadable draft"});
        }
      }
      return items.sort((a,b)=>b.time-a.time);
    },
  };
}
