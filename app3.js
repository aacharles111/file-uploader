(function () {
const API = CONFIG.relay;
const css = document.createElement("style");
css.textContent = ".extra{margin-top:16px;text-align:left;background:var(--card);border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px;font-size:14px}.extra summary{cursor:pointer;font-weight:600}.extra input,.extra textarea{display:block;width:100%;margin-top:8px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;font:inherit}.extra textarea{min-height:120px;font-family:ui-monospace,Menlo,monospace;font-size:13px}.extra .btn{margin-top:8px;padding:9px 20px;font-size:14px}.extra pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f4f6;border-radius:8px;padding:10px;font-size:12px;margin:8px 0 0}.extra ul{margin:8px 0 0}.extra li{padding:6px 10px;margin-bottom:4px}";
document.head.appendChild(css);
const box = document.createElement("div");
box.innerHTML = '<details class="extra"><summary>Paste text instead</summary><input id="pasteName" placeholder="File name, e.g. notes.md" autocomplete="off"><textarea id="pasteText" placeholder="File contents"></textarea><button class="btn" id="pasteBtn" type="button">Upload text</button></details>'
+ '<details class="extra" open><summary>Files in the repo</summary><ul id="fileList"><li>Loading…</li></ul></details>'
+ '<details class="extra"><summary>For agents and scripts (API)</summary><pre id="apiHelp"></pre></details>';
document.querySelector("main").appendChild(box);
$("apiHelp").textContent = "Uploads are saved immediately (no confirmation). Same name overwrites. Max 25 MB.\n\n"
+ "Upload:   POST " + API + "/api/upload\n"
+ "          multipart/form-data, field \"file\" (repeatable), optional field \"folder\"\n"
+ "    or    POST " + API + "/api/upload?name=notes.md  with the raw file as the body\n"
+ "    or    POST JSON {\"name\":\"notes.md\",\"text\":\"...\"}  or  {\"name\":\"a.png\",\"content\":\"<base64>\"}\n"
+ "Reply:    {\"ok\":true,\"saved\":[{\"name\":\"notes.md\",\"size\":46,\"url\":\"...\"}]}\n"
+ "List:     GET " + API + "/api/files\n"
+ "Download: GET " + API + "/api/file/<name>\n\n"
+ "Example:  curl -F \"file=@notes.md\" " + API + "/api/upload";
const size = (n) => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
async function loadFiles() {
  const ul = $("fileList");
  try {
    const r = await fetch(API + "/api/files", { cache: "no-store" });
    const j = await r.json();
    if (!r.ok || !j.ok) throw new Error(j.error || "HTTP " + r.status);
    const files = j.files.filter((f) => f.type === "file");
    ul.textContent = "";
    if (!files.length) { const li = document.createElement("li"); li.textContent = "No files yet"; ul.appendChild(li); return; }
    for (const f of files) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = f.download; a.target = "_blank"; a.rel = "noopener"; a.className = "name"; a.textContent = f.name;
      const s = document.createElement("span"); s.className = "status"; s.textContent = size(f.size);
      li.append(a, s); ul.appendChild(li);
    }
  } catch (e) {
    ul.textContent = ""; const li = document.createElement("li"); li.textContent = "Couldn't load the file list: " + e.message; ul.appendChild(li);
  }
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
