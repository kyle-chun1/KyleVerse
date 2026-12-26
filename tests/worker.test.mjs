import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { generateKeyPair, SignJWT, exportJWK, createLocalJWKSet } from 'jose';
import { createAdminHandler } from '../cloudflare/admin.mjs';
import { authenticateOwner } from '../cloudflare/auth.mjs';
import publicWorker from '../cloudflare/public.mjs';
import { ADMIN_JS } from '../cloudflare/admin-ui.mjs';

const schema=readFileSync(new URL('../cloudflare/migrations/0001_posts.sql',import.meta.url),'utf8');
function database(){const sql=new DatabaseSync(':memory:');sql.exec(schema);return {prepare(query){let args=[];const q=sql.prepare(query);return {bind(...values){args=values;return this;},async first(){return q.get(...args)??null;},async all(){return {results:q.all(...args)};},async run(){return {meta:{changes:Number(q.run(...args).changes)}};}};},close(){sql.close();}};}
const {privateKey,publicKey}=await generateKeyPair('RS256',{extractable:true});
const jwk=await exportJWK(publicKey);jwk.kid='test-key';jwk.alg='RS256';const keys=createLocalJWKSet({keys:[jwk]});
const owner='owner@example.test',issuer='https://test-team.cloudflareaccess.com',audience='test-aud',site='https://admin.example.test';
async function token({email=owner,iss=issuer,aud=audience,expires='1h',type='app'}={}) {return new SignJWT({email,type}).setProtectedHeader({alg:'RS256',kid:'test-key'}).setSubject('test-user').setIssuedAt().setIssuer(iss).setAudience(aud).setExpirationTime(expires).sign(privateKey);}
const ownerToken=await token();
const handler=createAdminHandler((request,env)=>authenticateOwner(request,env,()=>keys));
function environment(db){return {POSTS:db,ACCESS_TEAM_DOMAIN:issuer,ACCESS_AUDIENCE:audience,OWNER_EMAIL:owner,ASSETS:{fetch:()=>new Response('static page')}};}
function req(path,method='GET',data,auth=ownerToken,origin=site){const headers={};if(auth)headers['cf-access-jwt-assertion']=auth;if(method!=='GET'&&method!=='HEAD')headers.origin=origin;if(data!==undefined)headers['content-type']='application/json';return new Request(site+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)});}
const draft={title:'A sample reflection',category:'Devotional',body:'Hello **world**.',status:'draft'};

test('admin denies missing, invalid, foreign, expired and mis-scoped tokens, even for UI assets',async()=>{const db=database(),env=environment(db);try{assert.equal((await handler(req('/','GET',undefined,null),env)).status,401);assert.equal((await handler(req('/admin.js','GET',undefined,'junk'),env)).status,403);for(const bad of [await token({email:'other@example.test'}),await token({aud:'wrong'}),await token({iss:'https://other.cloudflareaccess.com'}),await token({expires:'-1h'}),await token({type:'org'})]){assert.equal((await handler(req('/api/posts','POST',draft,bad),env)).status,403);}assert.equal((await handler(req('/', 'GET'),{POSTS:db})).status,503);assert.equal((await handler(req('/api/posts','POST',draft,ownerToken,'https://other.example'),env)).status,403);assert.equal((await handler(req('/api/posts'),env)).status,200);const ui=await handler(req('/'),env);assert.equal(ui.status,200);assert.match(ui.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(ui.headers.get('cache-control'),/no-store/);assert.match(await ui.text(),/Writing Studio/);assert.doesNotThrow(()=>new Function(ADMIN_JS));assert.equal((await(await handler(req('/api/posts'),env)).json()).posts.length,0);}finally{db.close();}});

test('owner can create, edit, publish, archive, restore, and delete with conflict protection; public can only read published',async()=>{const db=database(),env=environment(db);const pub=(path,method='GET')=>publicWorker.fetch(new Request('https://kyleverse.me'+path,{method}),env);try{
  const create=await handler(req('/api/posts','POST',draft),env);assert.equal(create.status,201);let post=(await create.json()).post;
  const url='/api/writing/posts/'+post.slug;assert.equal((await pub(url)).status,404);assert.deepEqual((await(await pub('/api/writing/posts')).json()).posts,[]);
  let updated=await handler(req('/api/posts/'+post.id,'PUT',{...draft,title:'Edited draft',revision:post.revision}),env);post=(await updated.json()).post;assert.equal(post.title,'Edited draft');
  assert.equal((await handler(req('/api/posts/'+post.id,'PUT',{...draft,revision:1}),env)).status,409);
  updated=await handler(req('/api/posts/'+post.id,'PUT',{...draft,title:'Published',status:'published',revision:post.revision}),env);post=(await updated.json()).post;assert.equal(post.status,'published');assert.ok(post.published_at);
  const publicResult=await pub(url);assert.equal(publicResult.status,200);assert.equal(publicResult.headers.get('cache-control'),'no-store');const visible=(await publicResult.json()).post;assert.equal(visible.title,'Published');assert.match(visible.html,/<strong>world<\/strong>/);assert.equal('body' in visible,false);assert.equal('id' in visible,false);assert.equal((await(await pub('/api/writing/posts')).json()).posts.length,1);
  assert.equal((await pub('/api/writing/posts','POST')).status,405);assert.equal((await pub('/api/posts','POST')).status,404);assert.equal((await pub('/admin')).status,404);assert.equal(await(await pub('/')).text(),'static page');
  updated=await handler(req('/api/posts/'+post.id,'PUT',{...draft,status:'archived',revision:post.revision}),env);post=(await updated.json()).post;assert.equal((await pub(url)).status,404);assert.equal((await(await pub('/api/writing/posts')).json()).posts.length,0);
  updated=await handler(req('/api/posts/'+post.id,'PUT',{...draft,status:'draft',revision:post.revision}),env);post=(await updated.json()).post;assert.equal(post.status,'draft');assert.equal((await pub(url)).status,404);
  assert.equal((await handler(req('/api/posts/'+post.id,'DELETE',{revision:post.revision,confirm:false}),env)).status,400);
  assert.equal((await handler(req('/api/posts/'+post.id,'DELETE',{revision:post.revision,confirm:true},null),env)).status,401);
  assert.equal((await handler(req('/api/posts/'+post.id,'DELETE',{revision:post.revision,confirm:true}),env)).status,200);
  assert.equal((await handler(req('/api/posts/'+post.id),env)).status,404);assert.equal((await pub(url)).status,404);
}finally{db.close();}});

test('preview is private, inert HTML and dangerous URLs are not rendered; invalid and oversized posts fail closed',async()=>{const db=database(),env=environment(db);try{const body='<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n![x](https://example.test/track.png)';assert.equal((await handler(req('/api/preview','POST',{body},null),env)).status,401);const preview=await handler(req('/api/preview','POST',{body}),env);const html=(await preview.json()).html;assert.doesNotMatch(html,/<script|href="javascript:|<img/i);assert.match(html,/&lt;script&gt;/);assert.equal((await handler(req('/api/posts','POST',{...draft,category:'Unknown'}),env)).status,400);assert.equal((await handler(req('/api/posts','POST',{...draft,status:'published',body:' '}),env)).status,400);assert.equal((await handler(req('/api/posts','POST',{...draft,body:'x'.repeat(1050001)}),env)).status,413);assert.equal((await handler(req('/api/posts','POST',{...draft,body:'x'.repeat(200001)}),env)).status,400);assert.equal((await(await handler(req('/api/posts'),env)).json()).posts.length,0);}finally{db.close();}});
