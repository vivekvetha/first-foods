/* A stand-in for Firebase, for tests only. One shared "server" and one kit per phone, with offline queues,
   and the same edit rules as firestore.rules written again in JavaScript. It does NOT test firestore.rules itself. */
window.fakeFirebase = (family) => {
  const docs = new Map(), phones = [], copy = v => JSON.parse(JSON.stringify(v)), KINDS = ["profile","meals","custom","hidden","cleared"];
  const allowed = (user,op,path,data) => {
    const kind = path.split("/")[0], old = docs.get(path);
    if (!family.includes(user) || !KINDS.includes(kind)) return false;
    if (op === "del") return true;
    if (kind !== "meals") return Object.keys(data).length <= 6;
    const good = ["foods","date","reaction","rev","prev","created"].every(k => k in data) && Array.isArray(data.foods) && data.foods.length > 0 && data.foods.length <= 30
      && /^(\d{4}-\d{2}-\d{2})?$/.test(data.date) && ["none","mild","severe"].includes(data.reaction) && typeof data.rev === "string" && typeof data.prev === "string" && (data.notes || "").length <= 500;
    return good && data.prev === (old ? old.rev : "");
  };
  const tellAll = () => phones.forEach(p => { if (p.online) p.cache = new Map([...docs].map(([k,v]) => [k,copy(v)])); p.tell(); });
  const phone = (user) => {
    const p = {user,online:true,delay:20,cache:new Map(),queue:[],subs:[],signOuts:0};
    p.tell = () => p.subs.forEach(s => {
      if (!family.includes(p.user)) return s.bad({code:"permission-denied"});
      const seen = new Map(p.cache), pending = new Set();
      for (const w of p.queue) { if (w.op === "set") seen.set(w.path,w.data); else seen.delete(w.path); pending.add(w.path); }
      s.cb([...seen].filter(([k]) => k.startsWith(s.kind+"/")).map(([k,v]) => ({id:k.split("/")[1],data:copy(v),pending:pending.has(k)})),!p.online);
    });
    p.flush = async () => {
      if (p.busy) return; p.busy = true;
      while (p.online && p.queue.length) {
        await new Promise(r => setTimeout(r,p.delay)); if (!p.online) break;
        const w = p.queue[0], yes = allowed(p.user,w.op,w.path,w.data);
        if (yes) { if (w.op === "set") docs.set(w.path,w.data); else docs.delete(w.path); }
        p.queue.shift(); yes ? w.done() : w.fail({code:"permission-denied"}); tellAll();
      }
      p.busy = false;
    };
    const send = (op,path,data) => new Promise((done,fail) => { p.queue.push({op,path,data:data && copy(data),done,fail}); p.tell(); p.flush(); });
    p.net = on => { p.online = on; Object.defineProperty(p.win.navigator,"onLine",{configurable:true,get:() => on}); p.win.dispatchEvent(new p.win.Event(on ? "online" : "offline")); if (on) { tellAll(); p.flush(); } };
    p.kit = {
      onUser(cb) { p.cb = cb; setTimeout(() => cb(p.user ? {email:p.user} : null),10); },
      async signIn() { p.user = p.next; p.cb({email:p.user}); },
      async signOut() { p.signOuts++; p.user = null; p.cb(null); },
      watch(kind,cb,bad) { const s = {kind,cb,bad}; p.subs.push(s); setTimeout(() => { if (p.online && family.includes(p.user)) p.cache = new Map(docs); if (p.subs.includes(s)) p.tell(); },15); return () => { p.subs = p.subs.filter(x => x !== s); }; },
      set:(path,data) => send("set",path,data), del:path => send("del",path)
    };
    phones.push(p); return p;
  };
  return {docs,phone};
};
