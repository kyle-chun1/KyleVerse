'use strict';
const feed = document.getElementById('writing-feed');
const slug = new URLSearchParams(location.search).get('post');
const create = (tag, text, className) => { const el=document.createElement(tag); if(text!==undefined)el.textContent=text;if(className)el.className=className;return el; };
const dateText = date => new Date(date).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'});
function postLink(value) { const url=new URL(location.href);url.search='';url.hash='';if(value)url.searchParams.set('post',value);return url.href; }
async function get(path) {const response=await fetch(path,{cache:'no-store',credentials:'omit'});if(!response.ok)throw new Error('Unable to load writing.');return await response.json();}
async function showDetail() {
  if(!/^[a-z0-9-]{1,100}$/.test(slug))throw new Error('Post not found.');
  const {post}=await get('/api/writing/posts/'+encodeURIComponent(slug));
  const back=create('a','← Back to Writing','writing-back');back.href=postLink();const article=create('article',undefined,'writing-article');
  article.append(create('h2',post.title),create('p',post.category+' · '+dateText(post.published_at),'writing-meta'));
  const content=create('div',undefined,'writing-body');content.innerHTML=post.html;article.append(content);feed.replaceChildren(back,article);document.title=post.title+' – Kyle’s World';
}
async function showList() {
  const {posts}=await get('/api/writing/posts');feed.replaceChildren();
  if(!posts.length){feed.append(create('p','More to come.'));return;}
  const controls=create('div',undefined,'writing-controls');const label=create('label','Category');label.htmlFor='writing-category';const select=create('select');select.id='writing-category';
  for(const item of ['All',...new Set(posts.map(p=>p.category))]){const option=create('option',item);option.value=item;select.append(option);}controls.append(label,select);const list=create('div',undefined,'writing-list');feed.append(controls,list);
  function render(){list.replaceChildren();for(const post of posts.filter(p=>select.value==='All'||p.category===select.value)){const card=create('article',undefined,'writing-card-item');const heading=create('h2');const link=create('a',post.title);link.href=postLink(post.slug);heading.append(link);card.append(heading,create('p',post.category+' · '+dateText(post.published_at),'writing-meta'));list.append(card);}}
  select.addEventListener('change',render);render();
}
(slug?showDetail():showList()).catch(()=>{feed.replaceChildren(create('p',slug?'This post is unavailable.':'Writing will be available when the site is connected.'));if(slug){const back=create('a','← Back to Writing');back.href=postLink();feed.append(back);}});
