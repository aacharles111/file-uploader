const CONFIG = {
owner:  "aacharles111",
repo:   "uploads",
branch: "main",
folder: "",                       // folder inside the repo ("" = repo root)
overwrite: true,
token: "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"
};
const TOKEN_KEY = `gh-upload-token:${CONFIG.owner}/${CONFIG.repo}`;
const $ = (id) => document.getElementById(id);
const drop = $("drop"), input = $("file"), log = $("log"), dialog = $("setup");
let pending = [];
let queue = Promise.resolve();
$("target").innerHTML =
`Uploads to <code>${CONFIG.owner}/${CONFIG.repo}/${CONFIG.folder || ""}</code> on <code>${CONFIG.branch}</code>`;
function getToken() { return /^PASTE_/.test(CONFIG.token) ? "" : CONFIG.token; }
function setToken() {}
function api(path, opts = {}, token = getToken()) {
return fetch(`https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}${path}`, {
...opts,
headers: {
Authorization: `Bearer ${token}`,
Accept: "application/vnd.github+json",
"X-GitHub-Api-Version": "2022-11-28",
...(opts.body ? { "Content-Type": "application/json" } : {})
}
});
}
const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
function readBase64(file) {
return new Promise((resolve, reject) => {
const r = new FileReader();
r.onload = () => resolve(String(r.result).split(",")[1] || "");
r.onerror = () => reject(new Error("Couldn't read file"));
r.readAsDataURL(file);
});
}
function stamp(name) {
const t = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const i = name.lastIndexOf(".");
return i > 0 ? `${name.slice(0, i)}-${t}${name.slice(i)}` : `${name}-${t}`;
}
async function existingSha(path) {
const res = await api(`/contents/${encodePath(path)}?ref=${encodeURIComponent(CONFIG.branch)}`);
if (res.status === 404) return null;
if (!res.ok) throw await apiError(res);
const data = await res.json();
return Array.isArray(data) ? null : data.sha;
}
async function apiError(res) {
let msg = `GitHub error ${res.status}`;
try { const j = await res.json(); if (j.message) msg += `: ${j.message}`; } catch {}
if (res.status === 401) { setToken(""); msg = "Token invalid or expired"; }
if (res.status === 403 || res.status === 404) msg += " (check repo name and token permissions)";
const e = new Error(msg); e.status = res.status; return e;
}
function addRow(name) {
const li = document.createElement("li");
li.innerHTML = `<span class="name"></span><span class="status">Waiting…</span>`;
li.querySelector(".name").textContent = name;
log.prepend(li);
return {
status(text, cls) { li.className = cls || ""; li.querySelector(".status").textContent = text; },
link(url) {
const a = document.createElement("a");
a.href = url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Uploaded ✓";
const s = li.querySelector(".status"); s.textContent = ""; s.appendChild(a); li.className = "ok";
}
};
}
$("settings").style.display = "none";
function tokenProblem() { const t = $("target"); t.textContent = "Upload token is missing or no longer valid. Put a new token in app.js."; t.style.color = "var(--err)"; }
document.body.appendChild(Object.assign(document.createElement("script"), { src: "app2.js", onload() { openSetup = tokenProblem; } }));
