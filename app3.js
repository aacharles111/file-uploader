(function () {
const API = CONFIG.relay;
document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "agent.css" }));
const el = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild; };
const header = el('<header class="hdr"><h1>Upload files to github.com/aacharles111/uploads</h1><p>Files are saved immediately. No login, no token, no confirmation step.</p></header>');
const agent = el('<section class="card primary" id="agent-upload"><h2>For AI agents <span class="tag">START HERE</span></h2>'
+ '<p class="sub">Use Option A in a browser. Use Option B if you can send HTTP requests (no clicking needed).</p>'
+ '<h3>Option A: Paste the file, then click "Upload text"</h3>'
+ '<label for="pasteName">File name</label><input id="pasteName" placeholder="File name, e.g. notes.md" autocomplete="off">'
+ '<label for="pasteText">File contents</label><textarea id="pasteText" placeholder="File contents"></textarea>'
+ '<button class="btn" id="pasteBtn" type="button">Upload text</button>'
+ '<h3>Option B: HTTP API</h3><pre id="apiHelp"></pre></section>');
const files = el('<section class="card"><h2>Files in the repo</h2><ul id="fileList"><li>Loading…</li></ul></section>');
const human = el('<section class="card secondary"><h2>For people: upload from your computer</h2>'
+ '<p class="sub">Click "Choose files" or drag and drop files anywhere on this page. AI agents: don\'t use this, it opens a system file picker.</p></section>');
document.querySelector("main").prepend(header, agent);
agent.after(log);
log.after(files);
files.after(human);
human.append(drop, $("target"));
drop.querySelector(".btn").textContent = "Choose files";
drop.querySelector(".sub").textContent = "or drag and drop";
drop.setAttribute("aria-label", "Choose files from your computer (opens the system file picker; for people, not AI agents)");
$("apiHelp").textContent = "Upload, multipart (field \"file\"):\n"
+ "  curl -F \"file=@report.html\" " + API + "/api/upload\n\n"
+ "Upload, JSON:\n"
+ "  POST " + API + "/api/upload\n"
+ "  Content-Type: application/json\n"
+ "  {\"name\": \"report.html\", \"text\": \"<file contents>\"}\n"
+ "  binary files: {\"name\": \"a.png\", \"content\": \"<base64>\"}\n\n"
+ "Success: HTTP 200 and {\"ok\": true, \"saved\": [{\"name\": ..., \"github\": ...}]}\n"
+ "List files: GET " + API + "/api/files\n"
+ "Read back:  GET " + API + "/api/file/<name>\n\n"
+ "Max 25 MB per file. Same name overwrites. Folders allowed, e.g. docs/notes.md.";
const size = (n) => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
async function loadFiles() {
  const ul = $("fileList");
  const msg = (t) => { ul.textContent = ""; const li = document.createElement("li"); li.textContent = t; ul.appendChild(li); };
  try {
    const r = await fetch(API + "/api/files", { cache: "no-store" });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
    const list = j.files.filter((f) => f.type === "file");
    if (!list.length) return msg("No files yet");
    ul.textContent = "";
    for (const f of list) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = f.download; a.target = "_blank"; a.rel = "noopener"; a.className = "name"; a.textContent = f.name;
      const s = document.createElement("span"); s.className = "status"; s.textContent = size(f.size);
      li.append(a, s); ul.appendChild(li);
    }
  } catch (e) { msg("Couldn't load the file list: " + e.message); }
}
$("pasteBtn").addEventListener("click", () => {
  const name = $("pasteName").value.trim(), text = $("pasteText").value;
  if (!name) { $("pasteName").focus(); return; }
  const row = addRow(name);
  queue = queue.then(async () => {
    row.status("Uploading…");
    const r = await fetch(API + "/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, text }) });
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok || !j.ok) throw new Error(j.error || "Upload failed (" + r.status + ")");
    return j.saved[0].github || j.saved[0].url;
  }).then((u) => { row.link(u); $("pasteText").value = ""; loadFiles(); }).catch((e) => row.status(e.message, "err"));
});
const original = uploadOne;
uploadOne = async (f, r) => { const u = await original(f, r); loadFiles(); return u; };
loadFiles();
})();
