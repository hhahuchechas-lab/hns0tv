import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../index.mjs';

let app, base, cookie='', csrf='';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hnstv-test-'));
const request=async(url,body,headers={})=>{const r=await fetch(base+url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':csrf,...headers},body:body?JSON.stringify(body):undefined});const set=r.headers.getSetCookie?.()||[];for(const c of set){const [pair]=c.split(';');if(pair.startsWith('hnstv_session=')||pair.startsWith('hnstv_csrf=')){cookie=cookie.split(';').filter(x=>!x.trim().startsWith(pair.split('=')[0]+'=')).join(';')+'; '+pair;}}const j=await r.json().catch(()=>null);if(j?.csrf)csrf=j.csrf;return {r,j};};

test.before(async()=>{app=await createApp({dataDir:dir,adminPassword:'test-admin'});await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));base=`http://127.0.0.1:${app.server.address().port}`;});
test.after(()=>{app.server.close();fs.rmSync(dir,{recursive:true,force:true});});
test('JavaScript backend session and signup',async()=>{const s=await request('/api/auth/session');assert.equal(s.j.server,true);const r=await request('/api/auth/signup',{name:'Aisha Khan',email:'aisha@example.com',password:'Knowledge2026!',confirm_password:'Knowledge2026!'});assert.equal(r.r.status,201);assert.equal(r.j.user.name,'Aisha Khan');assert(!JSON.stringify(r.j).includes('password_hash'));});
test('catalog and protected API',async()=>{assert.equal((await request('/api/videos')).r.status,200);const d=await request('/api/series');assert(d.j.length>0);assert.equal((await request('/api/paid/courses')).j.number,'03442572441');});
test('paid receipt stays pending until approval',async()=>{const r=await request('/api/paid/submit',{course:'huroof-e-sawamit-basic',transaction_id:'EP12345678',sender_number:'03001234567'});assert.equal(r.r.status,201);assert.equal(r.j.order.status,'pending');assert.equal((await request('/api/paid/access/huroof-e-sawamit-basic')).r.status,403);});
test('editor relay endpoints are removed',async()=>{assert.equal((await request('/api/studio/status')).r.status,404);assert.equal((await request('/api/studio/connect',{key:'unused'})).r.status,404);});
