// Throwaway local copy for tests: http://127.0.0.1:8795  (its saved data is separate from the real page's, and it uses the sample my-data file)
// /share runs the family-sharing tests; /shared is the page wired to a stand-in for Firebase.
const http = require("http"), fs = require("fs"), path = require("path");
const files = {"/":"../index.html","/shared":"../index.html","/my-data.js":"../my-data.example.js","/tests/page-check.js":"page-check.js","/tests/share-check.js":"share-check.js","/tests/fake-firebase.js":"fake-firebase.js"};
http.createServer((q,r) => {
  const u = q.url.split("?")[0], f = files[u], p = f && path.join(__dirname,f), html = {"content-type":"text/html; charset=utf-8","cache-control":"no-store"};
  if (u === "/share") { r.writeHead(200,html); return r.end('<!DOCTYPE html><title>Sharing tests</title><script src="/tests/fake-firebase.js"></script><script src="/tests/share-check.js"></script>'); }
  if (!p || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  let t = fs.readFileSync(p,"utf8"); if (u === "/shared") t = t.replace("<title>",'<script>window.FirebaseKit = parent.nextKit</script><title>');
  r.writeHead(200,p.endsWith("js") ? {...html,"content-type":"text/javascript"} : html); r.end(t);
}).listen(8795,"127.0.0.1",() => console.log("http://127.0.0.1:8795"));
