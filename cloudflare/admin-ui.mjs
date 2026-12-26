export const ADMIN_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>KyleVerse Writing Studio</title><link rel="stylesheet" href="/admin.css"><script src="/admin.js" defer></script></head>
<body><header><div><p class="eyebrow">KYLEVERSE • PRIVATE</p><h1>Writing Studio</h1></div><div><span id="account"></span> <a href="/cdn-cgi/access/logout">Sign out</a></div></header>
<main><div class="notice" id="message" role="status" aria-live="polite">Loading your posts…</div><div class="layout">
<aside class="panel"><h2>Your posts</h2><button type="button" id="new" class="primary">+ New post</button><label for="filter">Filter</label><select id="filter"><option value="all">All posts</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select><div id="post-list"></div></aside>
<section class="panel"><h2 id="editor-title">New post</h2><p id="status" class="badge">Draft</p><form id="editor"><label for="title">Title</label><input id="title" maxlength="160" required placeholder="Give your writing a title"><label for="category">Category</label><select id="category"><option>Devotional</option><option>Blog</option><option>Prayer</option><option>News</option><option>Update</option><option>Other</option></select><label for="body">Content (Markdown)</label><textarea id="body" maxlength="200000" rows="15" placeholder="Write here…"></textarea><div class="actions"><button id="save" type="button" class="primary">Save draft</button><button id="preview-button" type="button">Preview</button><button id="publish" type="button">Publish</button><button id="archive" type="button" hidden>Archive</button><button id="restore" type="button" hidden>Restore to draft</button><button id="delete" type="button" class="danger" hidden>Delete</button></div></form><section id="preview-section" hidden><h2>Preview</h2><article id="preview"></article></section></section>
</div></main></body></html>`;

export const ADMIN_CSS = `:root{--cream:#F7F0E5;--ink:#504A43;--sage:#D7E4D1;--sand:#EAE1CE;--peach:#E8CFC3;--green:#506A58}*{box-sizing:border-box}body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.6 system-ui,sans-serif}header,main{max-width:1120px;margin:auto;padding:1.5rem 1rem}header{display:flex;justify-content:space-between;gap:1rem;align-items:center;border-bottom:1px solid #d5cbbb}h1,h2{font-family:Georgia,serif;font-weight:500;margin:.2rem 0 1rem;line-height:1.25}h1{font-size:clamp(2rem,6vw,3rem)}h2{font-size:1.65rem}.eyebrow{font-size:.75rem;letter-spacing:.12em;font-weight:700;margin:0;color:var(--green)}a{color:var(--green)}.notice{min-height:2.5rem;font-weight:600}.layout{display:grid;grid-template-columns:minmax(230px,1fr) minmax(0,2.5fr);gap:1.5rem;align-items:start}.panel{border:1px solid #d5cbbb;border-radius:12px;background:#faf7f0;padding:1.25rem;min-width:0}label{display:block;font-weight:650;margin-top:1rem;font-size:.92rem}input,select,textarea,button{font:inherit;color:inherit;border:1px solid #bdb4a8;border-radius:6px;background:white;padding:.65rem .8rem}input,select,textarea{display:block;width:100%;margin-top:.35rem}textarea{resize:vertical;min-height:14rem;line-height:1.7}button{cursor:pointer;min-height:44px}button:focus-visible,a:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid var(--green);outline-offset:2px}button:hover{background:var(--sand)}button:disabled{opacity:.5;cursor:not-allowed}.primary{background:var(--sage);font-weight:650}.danger{background:var(--peach);color:#7d301b}.actions{display:flex;gap:.5rem;flex-wrap:wrap;margin-top:1rem}.badge{font-size:.85rem;text-transform:capitalize;color:var(--green);font-weight:650}.post-row{display:block;text-align:left;width:100%;margin-top:.6rem;background:var(--cream);overflow-wrap:anywhere}.post-row small{display:block;color:var(--green)}.post-row[aria-current='true']{border:2px solid var(--green)}#preview-section{margin-top:2rem;border-top:1px solid #d5cbbb;padding-top:1rem}#preview{overflow-wrap:anywhere}pre{overflow:auto}blockquote{border-left:3px solid var(--green);padding-left:1rem;margin-left:0}@media(max-width:700px){header{align-items:flex-start;flex-direction:column}.layout{grid-template-columns:1fr}.panel{padding:1rem}}`;

export const ADMIN_JS = String.raw`
'use strict';
const byId = id => document.getElementById(id);
const form = byId('editor'), title = byId('title'), category = byId('category'), body = byId('body');
let current = null, items = [], dirty = false, busy = false;
const message = text => { byId('message').textContent = text; };
async function api(path, method='GET', data) {
  const opts = { method, credentials:'same-origin', cache:'no-store' };
  if (data !== undefined) { opts.headers = {'Content-Type':'application/json'}; opts.body = JSON.stringify(data); }
  const response = await fetch(path, opts);
  const result = await response.json().catch(()=>({error:'Sign in again or refresh the page.'}));
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
function lock(value) { busy=value; for (const node of document.querySelectorAll('button,input,select,textarea')) node.disabled=value; }
function showList() {
  const parent=byId('post-list'), filter=byId('filter').value;parent.replaceChildren();
  const visible=items.filter(post=>filter==='all'||post.status===filter);
  if(!visible.length){const p=document.createElement('p');p.textContent='No posts yet.';parent.append(p);return;}
  for(const post of visible){const b=document.createElement('button');b.className='post-row';b.type='button';b.textContent=post.title;b.setAttribute('aria-current',String(current?.id===post.id));const small=document.createElement('small');small.textContent=post.category+' · '+post.status;b.append(small);b.addEventListener('click',()=>openPost(post.id));parent.append(b);}
}
function setEditor(post) {
  current=post; title.value=post?.title||'';category.value=post?.category||'Devotional';body.value=post?.body||'';dirty=false;
  const state=post?.status||'draft';byId('editor-title').textContent=post?'Edit post':'New post';byId('status').textContent=state;
  byId('save').textContent=state==='draft'?'Save draft':state==='published'?'Save published changes':'Save archived changes';
  byId('publish').hidden=state==='published'||state==='archived';byId('archive').hidden=!post||state==='archived';byId('restore').hidden=state!=='archived';byId('delete').hidden=!post;
  byId('preview-section').hidden=true;byId('preview').replaceChildren();showList();
}
function canLeave(){return !dirty||confirm('Discard unsaved changes?');}
async function loadList(){items=(await api('/api/posts')).posts;showList();}
async function openPost(id){if(busy||!canLeave())return;lock(true);try{setEditor((await api('/api/posts/'+id)).post);message('Post loaded.');}catch(e){message(e.message);}finally{lock(false);}}
async function save(state){
  if(busy||!form.reportValidity())return;
  if(state==='published'&&!body.value.trim()){message('Write something before publishing.');return;}
  if(state==='published'&&!confirm('Publish these changes for everyone to read?'))return;
  if(state==='archived'&&current?.status!=='archived'&&!confirm('Archive this post and remove it from public view?'))return;
  lock(true);try{const data={title:title.value,category:category.value,body:body.value,status:state};if(current)data.revision=current.revision;
    const result=await api(current?'/api/posts/'+current.id:'/api/posts',current?'PUT':'POST',data);setEditor(result.post);await loadList();message(state==='published'?'Published.':state==='archived'?'Archived.':'Draft saved.');
  }catch(e){message(e.message);}finally{lock(false);}
}
byId('new').addEventListener('click',()=>{if(!busy&&canLeave()){setEditor(null);message('New draft.');title.focus();}});
byId('filter').addEventListener('change',showList);
form.addEventListener('input',()=>{dirty=true;});form.addEventListener('submit',e=>e.preventDefault());
byId('save').addEventListener('click',()=>save(current?.status||'draft'));
byId('publish').addEventListener('click',()=>save('published'));
byId('archive').addEventListener('click',()=>save('archived'));
byId('restore').addEventListener('click',()=>save('draft'));
byId('preview-button').addEventListener('click',async()=>{if(busy)return;lock(true);try{const {html}=await api('/api/preview','POST',{body:body.value});byId('preview').innerHTML=html;byId('preview-section').hidden=false;message('Preview only. Nothing published.');}catch(e){message(e.message);}finally{lock(false);}});
byId('delete').addEventListener('click',async()=>{if(busy||!current||!confirm('Permanently delete this post? This cannot be undone.'))return;lock(true);try{await api('/api/posts/'+current.id,'DELETE',{revision:current.revision,confirm:true});setEditor(null);await loadList();message('Post deleted.');}catch(e){message(e.message);}finally{lock(false);}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
lock(true);(async()=>{try{byId('account').textContent=(await api('/api/session')).email;await loadList();setEditor(null);message('Ready to write.');lock(false);}catch(e){message(e.message);}})();
`;
