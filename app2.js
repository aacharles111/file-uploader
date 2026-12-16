(function(){
const css=document.createElement("style");
css.textContent=".path{display:block;text-align:left;margin:0 0 14px;font-size:14px;font-weight:600}.path input{display:block;width:100%;margin-top:6px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;font:inherit;font-weight:400;background:var(--card);color:var(--ink)}.path small{display:block;font-weight:400;color:var(--muted);margin-top:4px;font-size:12px}";
document.head.appendChild(css);
const lab=document.createElement("label");
lab.className="path";
lab.innerHTML='Save to path<input id="path" type="text" placeholder="e.g. projects/brand-x/  or  docs/page.html" autocomplete="off" spellcheck="false"><small>Blank = repo root. End with / for a folder. A name with an extension renames a single file.</small>';
drop.parentNode.insertBefore(lab,drop);
})();
const pathInput=$("path");
try{pathInput.value=localStorage.getItem("gh-upload-path")||"";}catch{}
const cleanPath=(p)=>p.replace(/\\/g,"/").split("/").map(s=>s.trim()).filter(s=>s&&s!=="."&&s!=="..").join("/");
function destFor(file,count){
const raw=pathInput.value.trim();
const p=cleanPath(raw||CONFIG.folder);
if(!p)return file.name;
const last=p.split("/").pop();
if(raw&&count===1&&!/\/$/.test(raw)&&/\.[^./]+$/.test(last))return p;
return `${p}/${file.name}`;
}
function showTarget(){
const t=$("target");t.textContent="Uploads to ";
const c=document.createElement("code");c.textContent=`${CONFIG.owner}/${CONFIG.repo}/${cleanPath(pathInput.value||CONFIG.folder)}`;
t.appendChild(c);
}
showTarget();
pathInput.addEventListener("input",()=>{try{localStorage.setItem("gh-upload-path",pathInput.value);}catch{}showTarget();});
async function uploadOne(file,row,dest){
if(file.size>100*1024*1024)throw new Error("Over GitHub's 100 MB limit");
row.status("Uploading…");
const content=await readBase64(file);
let path=dest;
for(let attempt=0;attempt<3;attempt++){
let sha=await existingSha(path);
if(sha&&!CONFIG.overwrite){const i=dest.lastIndexOf("/");path=dest.slice(0,i+1)+stamp(dest.slice(i+1));sha=null;}
const res=await api(`/contents/${encodePath(path)}`,{method:"PUT",body:JSON.stringify({message:`Upload ${path}`,content,branch:CONFIG.branch,...(sha?{sha}:{})})});
if(res.ok){const j=await res.json();return j.content&&j.content.html_url;}
if(res.status===409||res.status===422){await new Promise(r=>setTimeout(r,800));continue;}
throw await apiError(res);
}
throw new Error("GitHub kept rejecting the commit; try again");
}
function handleFiles(files){
files=[...files];
if(!files.length)return;
if(!getToken()){pending.push(...files);openSetup();return;}
for(const file of files){
const dest=destFor(file,files.length);
const row=addRow(dest);
queue=queue.then(()=>uploadOne(file,row,dest))
.then(url=>url?row.link(url):row.status("Uploaded ✓","ok"))
.catch(err=>{row.status(err.message,"err");if(err.status===401)openSetup();});
}
}
function openSetup(){$("token").value="";$("setupError").textContent="";dialog.showModal();}
$("setupForm").addEventListener("submit",async(e)=>{
e.preventDefault();
const t=$("token").value.trim();
const btn=$("saveBtn");
btn.disabled=true;btn.textContent="Checking…";
try{
const res=await api("",{},t);
if(!res.ok)throw await apiError(res);
const repo=await res.json();
if(repo.permissions&&!repo.permissions.push)throw new Error("This token can't write to the repo");
setToken(t);dialog.close();
const files=pending;pending=[];handleFiles(files);
}catch(err){$("setupError").textContent=err.message;}
finally{btn.disabled=false;btn.textContent="Save";}
});
$("cancel").addEventListener("click",()=>{pending=[];dialog.close();});
$("settings").addEventListener("click",openSetup);
drop.addEventListener("click",()=>input.click());
drop.addEventListener("keydown",(e)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();input.click();}});
input.addEventListener("change",()=>{handleFiles(input.files);input.value="";});
let depth=0;
window.addEventListener("dragenter",(e)=>{e.preventDefault();depth++;document.body.classList.add("dragging");});
window.addEventListener("dragleave",()=>{if(--depth<=0){depth=0;document.body.classList.remove("dragging");}});
window.addEventListener("dragover",(e)=>e.preventDefault());
window.addEventListener("drop",(e)=>{
if(pathInput.contains(e.target))return;
e.preventDefault();depth=0;document.body.classList.remove("dragging");
handleFiles(e.dataTransfer.files);
});
