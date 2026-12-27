/* Sharing tests: several "phones" (frames) on one stand-in database. With serve.js running, open http://127.0.0.1:8795/share
   and run:   await shareCheck()   Nothing here touches the real Firebase project or any saved log. */
window.shareCheck = async () => {
  const W = ms => new Promise(r => setTimeout(r,ms)), res = [], ok = (n,v,info = "") => res.push([v ? "pass" : "FAIL",n,String(info)]);
  const db = fakeFirebase(["a@test","b@test"]);
  const open = async (user) => {
    const p = db.phone(user), f = document.createElement("iframe"); f.width = 390; f.height = 844; window.nextKit = p.kit;
    document.body.append(f); await new Promise(r => { f.onload = r; f.src = "/shared"; }); await W(150);
    p.win = f.contentWindow; p.doc = f.contentDocument; p.q = s => p.doc.querySelector(s); p.qa = s => [...p.doc.querySelectorAll(s)];
    p.click = (a,v,in_ = "") => { const e = p.q(`${in_} [data-act="${a}"]`+(v === undefined ? "" : `[data-v="${v}"]`)); if (!e) throw Error(`no ${a} ${v || ""}`); e.click(); };
    p.save = async (ms = 300) => { p.q("#mealform").requestSubmit(); await W(ms); };
    p.pick = food => { const i = p.q("#fq"); i.value = p.win.FirstFoods.FOODS.find(f => f.id === food).name; i.dispatchEvent(new p.win.Event("input",{bubbles:true})); p.click("pick",food); i.value = ""; i.dispatchEvent(new p.win.Event("input",{bubbles:true})); };
    p.note = v => { p.q("#fnote").value = v; p.q("#fnote").dispatchEvent(new p.win.Event("input",{bubbles:true})); };
    p.meal = async (food,note = "",ms) => { p.click("tab","today"); p.click("new",undefined,".hero"); p.pick(food); p.note(note); await p.save(ms); };
    p.status = () => p.q("#status").textContent; return p;
  };
  const meals = () => [...db.docs].filter(([k]) => k.startsWith("meals/")).map(([k,v]) => ({id:k.split("/")[1],...v}));
  try {
    const x = await open("stranger@test");
    ok("a stranger is turned away", /can't open the log/.test(x.q("#app").innerText) && x.q("nav").hidden && !x.q("#setup"));
    const out = await open(null);
    ok("signed out shows only the sign-in button", !!out.q('[data-act="signin"]') && out.q("nav").hidden && !out.q("#setup"));
    ok("sign-in explains what is stored and who sees it", /birth date/.test(out.q("#app").innerText) && /stored online/.test(out.q("#app").innerText) && /can see/.test(out.q("#app").innerText));
    out.next = "b@test"; out.click("signin"); await W(200); ok("signing in opens the log", !!out.q("#setup"), out.q("#app").innerText.slice(0,80));
    const a = await open("a@test"); ok("first person is asked for the birth date", !!a.q("#setup"));
    const d = new Date(); d.setDate(d.getDate()-200); a.q("#sbirth").value = d.toISOString().slice(0,10); a.q("#setup").requestSubmit(); await W(300);
    ok("setup reaches the database", db.docs.has("profile/main")); ok("second person's setup closes by itself", !out.q("#dlg").open && !out.q("nav").hidden);
    const b = out;

    await a.meal("rice","from a"); ok("a meal saves", meals().length === 1, a.q("#ferr")?.textContent); b.click("tab","log"); ok("the other phone sees it", /from a/.test(b.q("#app").innerText));
    ok("status says saved", /all changes saved/.test(a.status()), a.status());
    b.click("tab","today"); b.click("new",undefined,".hero"); b.pick("oats"); b.note("half typed"); await a.meal("carrot","second");
    ok("a new meal elsewhere keeps an open form", b.q("#dlg").open && b.q("#fnote").value === "half typed"); await b.save(); ok("and that form still saves", meals().length === 3);
    await Promise.all([a.meal("peas","same time a"),b.meal("beans","same time b")]); ok("two people saving at once keeps both", meals().filter(m => /same time/.test(m.notes)).length === 2);

    const m = meals().find(m => m.notes === "from a"); a.click("tab","log"); b.click("tab","log"); a.click("edit",m.id); b.click("edit",m.id);
    a.note("a edited"); await a.save(); b.note("b edited"); await b.save();
    ok("a clashing edit is refused", /Someone changed/.test(b.q("#ferr").textContent) && meals().find(x => x.id === m.id).notes === "a edited", b.q("#ferr").textContent);
    b.click("close"); if (b.q("#dlg").open) b.click("discard"); b.click("edit",m.id); b.note("b after reload"); await b.save(); ok("reopening then editing works", meals().find(x => x.id === m.id).notes === "b after reload");

    b.net(false); await b.meal("potato","no signal",400); ok("offline meal closes the form", !b.q("#dlg").open, b.q("#ferr")?.textContent); ok("offline status counts it", /1 change waiting to sync/.test(b.status()), b.status());
    b.click("tab","log"); ok("offline meal shows on that phone", /no signal/.test(b.q("#app").innerText)); ok("and is not on the server yet", !meals().some(m => m.notes === "no signal"));
    b.click("tab","log"); b.click("signout"); await W(50); ok("can't sign out with unsent changes", b.signOuts === 0 && /haven't synced/.test(b.q("#gateerr").textContent));
    b.net(true); await W(300); a.click("tab","log"); ok("it syncs when signal returns", /no signal/.test(a.q("#app").innerText) && /all changes saved/.test(b.status()), b.status());

    b.net(false); b.click("tab","log"); b.click("edit",m.id); b.note("stale"); await b.save(400); a.click("edit",m.id); a.note("a newest"); await a.save(); b.net(true); await W(400);
    ok("a stale offline edit never overwrites", meals().find(x => x.id === m.id).notes === "a newest"); ok("and its author is told", !b.q("#fatal").hidden && /wasn't saved/.test(b.q("#fatal").innerText)); b.click("okay"); ok("the notice can be closed", b.q("#fatal").hidden);

    b.net(false); b.click("edit",m.id); b.note("one"); await b.save(400); b.click("edit",m.id); b.note("two"); await b.save(400); b.net(true); await W(400);
    ok("two offline edits in a row both apply", meals().find(x => x.id === m.id).notes === "two" && b.q("#fatal").hidden);

    a.click("edit",m.id); a.click("del",undefined,"dialog"); a.click("del",undefined,"dialog"); await W(300); ok("a delete reaches everyone", !meals().some(x => x.id === m.id) && !b.q(`[data-act="edit"][data-v="${m.id}"]`));
    a.q("#toast button").click(); await W(300); ok("undo brings it back for everyone", meals().some(x => x.id === m.id) && !!b.q(`[data-act="edit"][data-v="${m.id}"]`));
    b.click("tab","log"); b.click("signout"); await W(150); ok("signing out hides the log", b.signOuts === 1 && b.q("nav").hidden && !/from|edited|two/.test(b.q("#app").innerText));
    ok("nothing is written to this browser's own log", !Object.keys(localStorage).some(k => k.startsWith("first-foods/")));
  } catch (e) { ok("script ran to the end",false,e.stack.slice(0,300)); }
  document.querySelectorAll("iframe").forEach(f => f.remove());
  return {passed:res.filter(r => r[0] === "pass").length,failed:res.filter(r => r[0] !== "pass").length,failures:res.filter(r => r[0] !== "pass")};
};
