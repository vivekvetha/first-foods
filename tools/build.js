// Copies only the files meant for the web into public/. my-data.js, the rules and the tests are never copied.
const fs = require("fs"), path = require("path"), root = path.join(__dirname,".."), out = path.join(root,"public");
const files = {"index.html":"index.html","web/sw.js":"sw.js","web/manifest.webmanifest":"manifest.webmanifest","web/icon-180.png":"icon-180.png","web/icon-192.png":"icon-192.png","web/icon-512.png":"icon-512.png"};
fs.mkdirSync(out,{recursive:true});
for (const f of fs.readdirSync(out)) if (!Object.values(files).includes(f)) { console.error("Unexpected file in public/: "+f+". Remove it first."); process.exit(1); }
for (const [a,b] of Object.entries(files)) fs.copyFileSync(path.join(root,a),path.join(out,b));
// Stop if anything private slipped into the page. Both private files are optional here.
const mine = path.join(root,"my-data.js"), rules = path.join(root,"firestore.rules"), secret = [...(fs.existsSync(mine) ? fs.readFileSync(mine,"utf8").match(/birth: "([^"]+)"/)?.slice(1) || [] : []),...(fs.existsSync(rules) ? fs.readFileSync(rules,"utf8").match(/[\w.+-]+@[\w.-]+\.\w+/g) || [] : [])];
for (const f of Object.values(files)) if (!f.endsWith("png")) { const t = fs.readFileSync(path.join(out,f),"utf8"); for (const s of secret) if (t.includes(s)) { fs.rmSync(path.join(out,f)); console.error("Stopped: private details found in "+f); process.exit(1); } }
console.log("public/ is ready: "+Object.values(files).join(", "));
