async function uploadOne(file, row) {
if (file.size > 100 * 1024 * 1024) throw new Error("Over GitHub's 100 MB limit");
row.status("Uploading…");
const content = await readBase64(file);
const dir = CONFIG.folder.replace(/^\/+|\/+$/g, "");
let name = file.name;
for (let attempt = 0; attempt < 3; attempt++) {
let path = dir ? `${dir}/${name}` : name;
let sha = await existingSha(path);
if (sha && !CONFIG.overwrite) { name = stamp(file.name); path = dir ? `${dir}/${name}` : name; sha = null; }
const res = await api(`/contents/${encodePath(path)}`, {
method: "PUT",
body: JSON.stringify({
message: `Upload ${name}`,
content,
branch: CONFIG.branch,
...(sha ? { sha } : {})
})
});
if (res.ok) { const j = await res.json(); return j.content && j.content.html_url; }
if (res.status === 409 || res.status === 422) { await new Promise(r => setTimeout(r, 800)); continue; }
throw await apiError(res);
}
throw new Error("GitHub kept rejecting the commit; try again");
}
function handleFiles(files) {
files = [...files];
if (!files.length) return;
if (!getToken()) { pending.push(...files); openSetup(); return; }
for (const file of files) {
const row = addRow(file.name);
queue = queue.then(() => uploadOne(file, row))
.then(url => url ? row.link(url) : row.status("Uploaded ✓", "ok"))
.catch(err => {
row.status(err.message, "err");
if (err.status === 401) openSetup();
});
}
}
function openSetup() {
$("token").value = "";
$("setupError").textContent = "";
dialog.showModal();
}
$("setupForm").addEventListener("submit", async (e) => {
e.preventDefault();
const t = $("token").value.trim();
const btn = $("saveBtn");
btn.disabled = true; btn.textContent = "Checking…";
try {
const res = await api("", {}, t);
if (!res.ok) throw await apiError(res);
const repo = await res.json();
if (repo.permissions && !repo.permissions.push) throw new Error("This token can't write to the repo");
setToken(t);
dialog.close();
const files = pending; pending = [];
handleFiles(files);
} catch (err) {
$("setupError").textContent = err.message;
} finally {
btn.disabled = false; btn.textContent = "Save";
}
});
$("cancel").addEventListener("click", () => { pending = []; dialog.close(); });
$("settings").addEventListener("click", openSetup);
drop.addEventListener("click", () => input.click());
drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
input.addEventListener("change", () => { handleFiles(input.files); input.value = ""; });
let depth = 0;
window.addEventListener("dragenter", (e) => { e.preventDefault(); depth++; document.body.classList.add("dragging"); });
window.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; document.body.classList.remove("dragging"); } });
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
e.preventDefault(); depth = 0; document.body.classList.remove("dragging");
handleFiles(e.dataTransfer.files);
});
