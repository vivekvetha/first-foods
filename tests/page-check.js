/* Behaviour tests and Apple guidance checks. Run at 390 x 844 on a throwaway localhost copy that has no saved log:
     node tests/serve.js      then, in that page's console:   await import("/tests/page-check.js"); await pageCheck()
   It refuses to run where a log already exists, and clears its own test data afterwards. */
window.pageCheck = async () => {
  const pre = "first-foods/", keys = c => Object.keys(localStorage).filter(k => k.startsWith(pre+c));
  if (location.protocol === "file:" || keys("").length) return "Refused: a log exists here, or this is the real file.";
  const W = ms => new Promise(r => setTimeout(r,ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
  const click = (a,v,in_ = "") => q(`${in_} [data-act="${a}"]`+(v === undefined ? "" : `[data-v="${v}"]`)).click();
  const type = (s,v,ev = "input") => { q(s).value = v; q(s).dispatchEvent(new Event(ev,{bubbles:true})); };
  const save = async () => { q("#mealform").requestSubmit(); await W(250); };
  const {plus} = FirstFoods, d = new Date(), T = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const meals = () => keys("meals/").map(k => ({id:k.split("/")[2],...JSON.parse(localStorage[k])}));
  const res = [], ok = (n,v,info = "") => res.push([v ? "pass" : "FAIL",n,info]);
  const real = Storage.prototype.setItem, active = () => { const e = document.activeElement; return e.id || (e.dataset.act||e.tagName)+":"+(e.dataset.v||""); };
  try {
    qa('#setup input[type="checkbox"]').forEach(c => c.checked = false);
    q("#sbirth").value = plus(T,-200);
    /* A browser reports a half-typed date as empty with badInput. Scripts can't type one, so set the flag. */
    const half = (s,on) => on ? Object.defineProperty(q(s),"validity",{configurable:true,value:{badInput:true}}) : delete q(s).validity;
    q("#sc1").checked = true; half("#sd1",true); q("#setup").requestSubmit(); await W(250);
    ok("setup refuses a half-filled food date", keys("").length === 0 && /Finish the date for sweet potato/i.test(q("#ferr")?.textContent) && active() === "sd1");
    if (!q("#setup")) throw Error("setup saved a half-filled date");
    { const box = e => e.getBoundingClientRect(), e = box(q("#ferr")), f = box(q("#sd1")), d = box(q("#dlg")); ok("the reason and the field are both on screen", e.height > 0 && e.bottom <= Math.min(d.bottom,innerHeight) && f.top >= d.top && f.bottom <= box(q("#setup .foot")).top, Math.round(e.top)+" "+Math.round(f.bottom)); }
    half("#sd1",false); q("#sc1").checked = false; q("#setup").requestSubmit(); await W(250);
    ok("setup saves", keys("profile/").length === 1);

    /* several days */
    click("new",undefined,".hero"); ok("today is chosen by default", q('#days [aria-pressed="true"]').dataset.v === T);
    click("pick","rice"); click("pickday",plus(T,-1)); click("pickday",plus(T,-2)); ok("calendar is hidden at first", q("#earlier").hidden); click("otherday"); ok("Other day opens the calendar", !q("#earlier").hidden && active() === "fdate"); type("#fdate",plus(T,-12),"change"); ok("calendar hides after choosing", q("#earlier").hidden && active() === "pickday:"+plus(T,-12));
    ok("save button counts days", q("#fsave").textContent === "Save 4 meals"); ok("earlier day becomes a chip", !!q(`#days [data-v="${plus(T,-12)}"][aria-pressed="true"]`));
    click("pickday",plus(T,-12)); await save();
    ok("3 days make 3 separate meals", meals().map(m => m.date).sort().join() === [plus(T,-2),plus(T,-1),T].join()); ok("message counts meals", /3 meals saved/.test(q("#toast").innerText));
    click("new",undefined,".hero"); click("pick","rice"); click("pickday",T); await save(); ok("no day is refused", /at least one day/.test(q("#ferr").textContent));
    type("#fdate",plus(T,3),"change"); ok("future day is refused", /between her birth/.test(q("#ferr").textContent));
    click("pickday",T); click("pickday",plus(T,-1)); q("input[value=mild]").click(); await save(); ok("reaction needs a single day", /Choose only the day/.test(q("#ferr").textContent) && meals().length === 3);
    q("input[value=none]").click(); let n = 0; Storage.prototype.setItem = function (k,v) { if (++n > 1) throw Error("full"); return real.call(this,k,v); };
    await save(); ok("part-saved days are reported", /Only 1 of 2/.test(q("#ferr").textContent)); Storage.prototype.setItem = real;
    await save(); ok("retry makes no duplicates", meals().length === 5 && !q("#dlg").open);

    /* half-filled dates */
    const before = meals().length; click("new",undefined,".hero"); click("pick","rice"); click("otherday"); half("#fdate",true); await save();
    ok("meal refuses a half-filled date", meals().length === before && /Finish the date/.test(q("#ferr").textContent) && active() === "fdate");
    click("otherday"); half("#fdate",true); await save(); ok("a closed calendar doesn't block saving", meals().length === before+1 && !q("#dlg").open);

    /* failures, clashes, reactions */
    click("new",undefined,".hero"); click("pick","rice"); type("#fnote","<img src=x onerror=window.X=1>"); Storage.prototype.setItem = () => { throw Error("full"); };
    await save(); ok("failed save keeps the form open", q("#dlg").open && /Not saved/.test(q("#ferr").textContent)); Storage.prototype.setItem = real;
    await save(); await W(100); ok("notes are never run as code", !window.X);
    const m = meals().at(-1), k = pre+"meals/"+m.id; click("tab","log"); click("edit",m.id); localStorage[k] = JSON.stringify({...JSON.parse(localStorage[k]),rev:"other"});
    await save(); ok("clashing edit is refused", /Someone changed/.test(q("#ferr").textContent)); click("close"); click("tab","today");
    click("new",undefined,".hero"); click("pick","rice"); click("pick","oats"); ok("one new food with a known one is fine", !/both new/.test(q("#fnotes").innerText)); type("#fq","egg"); click("pick","egg"); type("#fq",""); ok("two untried foods warn", /both new/.test(q("#fnotes").innerText)); click("close"); click("discard");
    click("new",undefined,".hero"); type("#fq","egg"); click("pick","egg"); type("#fq",""); q("input[value=severe]").click(); ok("emergency help shows", !q("#redflags").hidden && /112/.test(q("#redflags").innerText)); await save(); click("close",undefined,"dialog");
    ok("reaction pauses the food", /egg/.test(q("#app .alert").innerText) && !qa(".sug h3").some(e => e.textContent === "Egg"));
    ok("gap note shows for an allergen", new RegExp("Next new food from").test(q("#app").innerText));
    const sick = meals().find(x => x.reaction === "severe").id; click("edit",sick); click("del"); click("del"); await W(250); ok("delete works", !meals().some(x => x.id === sick)); q("#toast button").click(); await W(250); ok("undo works", meals().some(x => x.id === sick));
    click("new",undefined,".hero"); type("#fq","Honey"); click("addfood"); click("savefood"); await W(250); ok("honey warns", /No honey/.test(q("#fnotes").innerText)); click("close"); ok("cancel asks before discarding", !q("#fask").hidden); click("discard");

    /* emergency help, honesty about the notes, and button weight */
    const full = () => (q("#app").innerText.match(/Get emergency help now/g) || []).length, calls = s => ["112","108"].every(n => { const a = q(s+' a[href="tel:'+n+'"]'); return a && a.offsetParent && a.getBoundingClientRect().height >= 43.9; });
    click("tab","today","nav"); ok("full emergency text appears once on Today", full() === 1, full()); ok("emergency numbers can be tapped", calls("#app"));
    ok("Today has one or two strong buttons", qa("#app button.main").length >= 1 && qa("#app button.main").length <= 2, qa("#app button.main").length); ok("Today says the notes aren't reviewed", /not been reviewed by a doctor or dietitian/.test(q("#app").innerText));
    for (const t of ["today","progress"]) { click("tab",t,"nav"); const b = q('#app .alert [data-act="help"]'); ok(t+": the pause note links to emergency help", !!b); if (b) { b.focus(); b.click(); ok(t+": help opens with numbers to tap", q("#dlg").open && calls("#dlg")); click("close",undefined,"#dlg"); ok(t+": focus returns after help", active() === "help:"); } }
    ok("Progress doesn't repeat the emergency text", full() === 0, full()); click("tab","foods","nav"); click("food","rice"); ok("a food's page says the notes aren't reviewed", /not been reviewed by a doctor or dietitian/.test(q("#dlg").innerText)); click("close",undefined,"#dlg"); click("tab","today","nav");

    /* food filters: each must show exactly the foods it names */
    click("tab","foods","nav"); click("food","oats"); click("hide","oats"); await W(250); click("tab","foods","nav");
    const had = new Set(meals().flatMap(x => x.foods)), F = FirstFoods.FOODS, own = keys("custom/").map(k => ({id:k.split("/")[2],iron:"",...JSON.parse(localStorage[k])})), everyFood = [...F,...own];
    const want = {all:f => f.id !== "oats",tried:f => had.has(f.id) && f.id !== "oats",untried:f => !had.has(f.id) && f.id !== "oats",iron:f => !!f.iron && f.id !== "oats",allergen:f => !!f.allergen && f.id !== "oats",hidden:f => f.id === "oats"};
    for (const k in want) {
      click("filt",k); const got = qa("#list .food").map(b => b.dataset.v).sort(), exp = everyFood.filter(want[k]).map(f => f.id).sort();
      ok("filter: "+k, got.join() === exp.join() && q("#list").innerText.startsWith("Showing "+exp.length+" of"), "shows "+got.length+", should show "+exp.length);
    }
    click("filt","all"); ok("every food has its own picture", F.every(f => FirstFoods.PICS[f.id]) && new Set(F.map(f => FirstFoods.PICS[f.id])).size === F.length && qa("#list .food").every(b => b.querySelector(".pic svg g").children.length && b.querySelector(".pic").getBoundingClientRect().width > 40));
    click("filt","tried"); type("#q","egg"); ok("filter and search work together", qa("#list .food").map(b => b.dataset.v).join() === "egg"); type("#q",""); click("filt","all"); click("tab","today","nav");

    /* Apple guidance: accessibility.md, color.md, buttons.md, modality.md, tab-bars.md */
    const cv = document.createElement("canvas").getContext("2d",{willReadFrequently:true});
    const rgb = c => { cv.clearRect(0,0,1,1); cv.fillStyle = c; cv.fillRect(0,0,1,1); return [...cv.getImageData(0,0,1,1).data]; };
    const lum = c => c.slice(0,3).map(v => v/255).map(v => v <= .03928 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((s,v,i) => s+v*[.2126,.7152,.0722][i],0);
    const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 250) return c; } return [255,255,255,255]; };
    const ratio = (a,b) => { a = lum(a); b = lum(b); return (Math.max(a,b)+.05)/(Math.min(a,b)+.05); };
    const seen = e => e.offsetParent && !e.closest("[hidden]");
    const audit = root => {
      const o = {low:[],small:[],tiny:[],cut:[],noname:[]};
      for (const e of root.querySelectorAll("*")) {
        if (!seen(e)) continue; const s = getComputedStyle(e), b = e.getBoundingClientRect(), text = [...e.childNodes].some(x => x.nodeType === 3 && x.data.trim());
        if (text && !e.closest(".bowl")) { const big = parseFloat(s.fontSize) >= 24 || +s.fontWeight >= 700 && parseFloat(s.fontSize) >= 18.6, c = ratio(rgb(s.color),bgOf(e)); if (c < (big ? 3 : 4.5)) o.low.push(e.textContent.trim().slice(0,20)+" "+c.toFixed(1)); if (parseFloat(s.fontSize) < 11) o.small.push(e.textContent.slice(0,20)); }
        if (e.matches("button,a.call,.opt span,input:not([type=radio])") && (b.width < 43.9 || b.height < 43.9)) o.tiny.push((e.innerText || e.id)+" "+Math.round(b.width)+"x"+Math.round(b.height));
        if (e.matches("button,h1,h2,h3,p,small,.opt span") && e.scrollWidth > e.clientWidth+2 && s.display !== "inline") o.cut.push(e.textContent.slice(0,20));
        if (e.matches("button,input,textarea,select") && !(e.innerText || e.getAttribute("aria-label") || e.labels?.length)) o.noname.push(e.id || e.outerHTML.slice(0,40));
      }
      return o;
    };
    const every = async (label,size) => {
      const all = {low:[],small:[],tiny:[],cut:[],noname:[],wide:[]}, add = (o,w) => { for (const x in o) all[x].push(...o[x].map(y => w+": "+y)); };
      for (const t of ["today","log","foods","progress"]) { click("tab",t,"nav"); add(audit(document.body),t); if (document.documentElement.scrollWidth > innerWidth) all.wide.push(t); }
      click("tab","today","nav"); click("new",undefined,".hero"); click("pickday",plus(T,-1)); click("otherday"); add(audit(q("#dlg")),"form"); if (q("#dlg").scrollWidth > q("#dlg").clientWidth) all.wide.push("form"); click("close"); click("discard");
      const f = (n,x) => ok(label+": "+n,!all[x].length,[...new Set(all[x])].slice(0,6).join("; "));
      f("no sideways scrolling","wide"); f("no text cut off","cut");
      if (!size) { f("text contrast","low"); f("text at least 11px","small"); f("controls at least 44px","tiny"); f("every control has a name","noname"); }
    };
    const root = document.documentElement;
    root.style.colorScheme = "light"; await every("light"); root.style.colorScheme = "dark"; await every("dark");
    ok("dark: top strip stays dark", lum(rgb(getComputedStyle(q(".draft")).backgroundColor)) < .1); click("new",undefined,".hero"); { const s = getComputedStyle(q("#dlg")), c = ratio(rgb(s.borderTopColor),rgb(s.backgroundColor)); ok("dark: pop-ups have a visible edge", parseFloat(s.borderTopWidth) >= 1 && c >= 3, s.borderTopWidth+" "+c.toFixed(1)); } click("close"); root.style.colorScheme = "";
    root.style.fontSize = "32px"; ok("text doubles at 200%", parseFloat(getComputedStyle(document.body).fontSize) >= 33); await every("200% text",true); root.style.fontSize = "";
    click("tab","foods","nav"); const f = q('[data-act="filt"][data-v="iron"]'); f.focus(); f.click(); ok("focus stays on a filter", active() === "filt:iron");
    click("tab","today","nav"); const lb = q('.hero [data-act="new"]'); lb.focus(); lb.click(); ok("pop-up is named and focused", active() === "dlgtitle" && !!document.getElementById(q("#dlg").getAttribute("aria-labelledby")));
    const y = q(`#days [data-v="${plus(T,-1)}"]`); y.focus(); y.click(); ok("focus stays on a chosen day", active() === "pickday:"+plus(T,-1)); click("close"); click("discard"); ok("focus returns after closing", active() === "new:");
    ok("four one-word tabs with icons", qa("nav button").length === 4 && qa("nav button").every(b => b.querySelector("svg") && !/\s/.test(b.textContent.trim())));
    ok("buttons have a pressed look", [...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => /button:active/.test(r.selectorText)); } catch { return false; } }));
  } catch (e) { ok("check ran to the end",false,e.message+" "+(e.stack||"").split("\n")[1]); }
  finally { Storage.prototype.setItem = real; keys("").forEach(k => localStorage.removeItem(k)); document.documentElement.style.cssText = ""; }
  const bad = res.filter(r => r[0] === "FAIL");
  return {passed:res.length-bad.length,failed:bad.length,failures:bad};
};
