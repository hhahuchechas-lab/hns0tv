import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.mjs';
import { authModule } from './auth.mjs';
import { createCatalog, matcher } from './catalog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'hnstv-web');
const paidCatalog = JSON.parse(fs.readFileSync(path.join(WEB, 'data/paid-courses.json'), 'utf8'));
const paidCourse = (slug) => paidCatalog.find(c => c.slug === slug || c.id === slug);
const now = () => new Date().toISOString();
const safe = (s) => String(s || '').replace(/[<>]/g, '');
const id = () => crypto.randomBytes(6).toString('hex').toUpperCase();

export async function createApp(options = {}) {
  const dataDir = options.dataDir || path.join(ROOT, 'data');
  const db = await openDatabase(dataDir);
  const catalog = createCatalog(path.join(WEB, 'data/channel.json'));
  const app = express();
  const server = http.createServer(app);
  const auth = authModule(db, { dataDir, publicUrl: process.env.HNSTV_PUBLIC_URL, smtpHost: process.env.HNSTV_SMTP_HOST, smtpPort: Number(process.env.HNSTV_SMTP_PORT || 587), smtpUser: process.env.HNSTV_SMTP_USER, smtpPassword: process.env.HNSTV_SMTP_PASSWORD, smtpSecure: process.env.HNSTV_SMTP_SSL === '1', mailFrom: process.env.HNSTV_MAIL_FROM, devMail: process.env.HNSTV_DEV_MAIL === '1', secure: process.env.NODE_ENV === 'production' });
  const adminPassword = options.adminPassword || process.env.HNSTV_ADMIN_PASSWORD || 'hnstv123';
  const adminToken = crypto.randomBytes(32).toString('hex');
  process.env.HNSTV_ADMIN_SESSION = adminToken;
  app.disable('x-powered-by');
  app.use(express.json({ limit: '3mb' }));
  app.use(express.urlencoded({ extended: true, limit: '3mb' }));
  app.use(cookieParser());
  app.use((req, res, next) => { res.set('X-Content-Type-Options','nosniff'); res.set('Referrer-Policy','strict-origin-when-cross-origin'); if (req.path.startsWith('/api/')) res.set('Cache-Control','private, no-store'); next(); });
  auth.routes(app);

  const adminOnly = (req,res,next) => req.cookies.hnstv_admin === adminToken ? next() : res.status(401).json({error:'Admin login required.'});
  const qr = () => db.get("SELECT value FROM settings WHERE key='merchant_qr'")?.value || '';
  const order = (row) => row ? { id:row.id, course_slug:row.course_slug, amount:row.amount, transaction_id:row.transaction_id, sender_number:row.sender_number, status:row.status, note:row.note, created_at:row.created_at, reviewed_at:row.reviewed_at } : null;
  const entitlements = (userId) => db.all('SELECT course_slug FROM entitlements WHERE user_id=?',[userId]).map(r=>r.course_slug);

  app.get('/api/channel', auth.requireUser, (req,res)=>res.json(catalog.get()));
  app.get('/api/videos', auth.requireUser, (req,res)=>{
    let items=[...catalog.get().videos]; const {type,topic,q,sort='recent'}=req.query;
    if(type) items=items.filter(v=>v.kind===type); if(topic) items=items.filter(v=>(v.topics||[]).includes(topic)); if(q) items=items.filter(v=>matcher(q)(`${v.title} ${v.clean}`));
    if(sort==='popular') items.sort((a,b)=>(b.views||0)-(a.views||0)); else if(sort==='oldest') items.sort((a,b)=>(a.date||'').localeCompare(b.date||'')); else items.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
    const page=Math.max(1,Number(req.query.page)||1), per=Math.min(200,Math.max(1,Number(req.query.per_page)||24)); res.json({total:items.length,page,per_page:per,items:items.slice((page-1)*per,page*per)});
  });
  app.get('/api/videos/:id', auth.requireUser, (req,res)=>{ const v=catalog.get().videos.find(v=>v.id===req.params.id); if(!v) return res.status(404).json({error:'Video not found'}); res.json({...v,series:catalog.get().series.filter(s=>s.video_ids.includes(v.id)).map(s=>s.slug)}); });
  app.get('/api/series', auth.requireUser, (req,res)=>res.json(catalog.get().series));
  app.get('/api/series/:slug', auth.requireUser, (req,res)=>{ const s=catalog.get().series.find(s=>s.slug===req.params.slug||s.id===req.params.slug); if(!s) return res.status(404).json({error:'Series not found'}); res.json({...s,videos:s.video_ids.map(id=>catalog.get().videos.find(v=>v.id===id)).filter(Boolean)}); });
  app.get('/api/search', auth.requireUser, (req,res)=>{ const q=String(req.query.q||''); const m=matcher(q); res.json({query:q,series:catalog.get().series.filter(s=>m(`${s.name} ${s.title} ${s.urdu} ${s.slug}`)),videos:catalog.get().videos.filter(v=>m(`${v.title} ${v.clean}`)).slice(0,100)}); });
  app.get('/api/posts', (req,res)=>res.json(catalog.get().posts||[]));
  app.get('/api/latest', async (req,res)=>{ const added=await catalog.refresh(); res.json({added,updated:[],total:catalog.get().videos.length,generated_at:catalog.get().generated_at}); });

  app.get('/api/questions', (req,res)=>res.json(db.all('SELECT id,video_id,name,question,answer,created_at,answered_at FROM questions WHERE video_id=? ORDER BY id DESC LIMIT 100',[String(req.query.video||'')])));
  app.post('/api/questions', (req,res)=>{
    const {video,name='',question,website}=req.body||{}; if(website) return res.status(201).json({ok:true});
    if(!/^[\w-]{11}$/.test(video||'')) return res.status(400).json({error:'Invalid video ID.'});
    if(String(question||'').trim().length<5 || String(question).length>1000) return res.status(400).json({error:'Enter a question between 5 and 1000 characters.'});
    db.run('INSERT INTO questions (video_id,name,question,ip) VALUES (?,?,?,?)',[video,String(name).slice(0,60),String(question).trim(),req.ip]);
    res.status(201).json(db.get('SELECT id,video_id,name,question,answer,created_at,answered_at FROM questions ORDER BY id DESC LIMIT 1'));
  });

  app.get('/api/paid/courses',(req,res)=>res.json({courses:paidCatalog,number:'03442572441',qr:qr()}));
  app.get('/api/paid/status',auth.requireUser,(req,res)=>res.json({orders:db.all('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC',[req.user.id]).map(order),entitlements:entitlements(req.user.id),qr:qr()}));
  app.post('/api/paid/submit',auth.requireUser,auth.csrfCheck,(req,res)=>{
    const c=paidCourse(req.body?.course); if(!c) return res.status(404).json({error:'Course not found.'});
    const tx=String(req.body.transaction_id||'').replace(/\s/g,'').toUpperCase(), phone=String(req.body.sender_number||'').replace(/[\s()-]/g,'');
    if(!/^[A-Z0-9-]{6,64}$/.test(tx)) return res.status(400).json({error:'Enter a valid transaction ID.'});
    if(!/^(03\d{9}|\+923\d{9})$/.test(phone)) return res.status(400).json({error:'Enter a valid Pakistani mobile number.'});
    if(db.get('SELECT id FROM orders WHERE transaction_id=?',[tx])) return res.status(409).json({error:'This transaction ID was already submitted.'});
    const existing=db.get("SELECT * FROM orders WHERE user_id=? AND course_slug=? AND status IN ('pending','approved')",[req.user.id,c.slug]); if(existing) return res.json({order:order(existing)});
    const oid='HNS-'+id(); db.run('INSERT INTO orders (id,user_id,course_slug,amount,transaction_id,sender_number) VALUES (?,?,?,?,?,?)',[oid,req.user.id,c.slug,2250,tx,phone]);
    res.status(201).json({order:order(db.get('SELECT * FROM orders WHERE id=?',[oid])),message:'Receipt submitted. Access opens after admin verification.'});
  });
  app.get('/api/paid/access/:slug',auth.requireUser,(req,res)=>{ const c=paidCourse(req.params.slug); if(!c) return res.status(404).json({error:'Course not found.'}); if(!entitlements(req.user.id).includes(c.slug)) return res.status(403).json({error:'Payment verification required.',code:'PAYMENT_REQUIRED'}); res.json({course:c,url:`https://www.youtube.com/playlist?list=${c.id}`}); });

  app.use('/api/admin', (req,res,next)=>req.method==='POST' ? auth.csrfCheck(req,res,next) : next());
  app.get('/api/admin/status',(req,res)=>res.json({authenticated:req.cookies.hnstv_admin===adminToken,csrf:auth.csrf(req,res)}));
  app.post('/api/admin/login', (req,res)=>{ if(req.body?.password!==adminPassword) return res.status(401).json({error:'Incorrect admin password.'}); res.cookie('hnstv_admin',adminToken,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/'}); res.json({ok:true}); });
  app.post('/api/admin/logout',adminOnly,(req,res)=>{res.clearCookie('hnstv_admin');res.json({ok:true});});
  app.get('/api/admin/data',adminOnly,(req,res)=>res.json({videos:catalog.get().videos.length,series:catalog.get().series.length,generated_at:catalog.get().generated_at,questions:db.all('SELECT * FROM questions ORDER BY id DESC LIMIT 300'),orders:db.all('SELECT o.*,u.name,u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC'),qr:qr()}));
  app.post('/api/admin/answer/:id',adminOnly,(req,res)=>{db.run('UPDATE questions SET answer=?,answered_at=? WHERE id=?',[String(req.body.answer||'').slice(0,3000),now(),Number(req.params.id)]);res.json({ok:true});});
  app.post('/api/admin/delete/:id',adminOnly,(req,res)=>{db.run('DELETE FROM questions WHERE id=?',[Number(req.params.id)]);res.json({ok:true});});
  app.post('/api/admin/paid/review/:id',adminOnly,(req,res)=>{const r=db.get('SELECT * FROM orders WHERE id=?',[req.params.id]);if(!r||r.status!=='pending')return res.status(400).json({error:'Order not found or already reviewed.'});if(!['approve','reject'].includes(req.body.action))return res.status(400).json({error:'Invalid action.'});db.run('UPDATE orders SET status=?,reviewed_at=? WHERE id=?',[req.body.action==='approve'?'approved':'rejected',now(),r.id]);if(req.body.action==='approve')db.run('INSERT OR IGNORE INTO entitlements (user_id,course_slug,order_id) VALUES (?,?,?)',[r.user_id,r.course_slug,r.id]);res.json({ok:true});});
  app.post('/api/admin/paid/qr',adminOnly,(req,res)=>{const value=String(req.body.qr||'');if(!/^data:image\/(png|jpeg);base64,/.test(value)||value.length>2800000)return res.status(400).json({error:'Upload a PNG/JPG under 2 MB.'});db.run("INSERT OR REPLACE INTO settings (key,value) VALUES ('merchant_qr',?)",[value]);res.json({ok:true});});
  app.post('/api/admin/refresh',adminOnly,async(req,res)=>{const d=await catalog.refreshAll();res.json({ok:true,total:d.videos.length,series:d.series.length});});

  app.get('/manifest.webmanifest',(req,res)=>res.sendFile(path.join(ROOT,'public/manifest.webmanifest')));
  app.get('/sw.js',(req,res)=>{res.set('Service-Worker-Allowed','/');res.sendFile(path.join(ROOT,'public/sw.js'));});
  app.get('/admin',(req,res)=>res.sendFile(path.join(WEB,'admin.html')));
  app.get(['/studio','/live-editor'],(req,res)=>res.redirect(301,'/#/live'));
  app.get('/download/android',(req,res)=>{const file=path.join(WEB,'static/app/HNS-TV.apk');if(!fs.existsSync(file))return res.status(404).json({error:'APK not built yet. Use Install app for PWA installation.'});res.download(file,'HNS-TV.apk');});
  app.use('/static',express.static(path.join(WEB,'static')));
  app.use('/icons',express.static(path.join(ROOT,'public/icons')));
  app.use(express.static(path.join(ROOT,'dist')));
  app.use((req,res)=>{
    if(req.method!=='GET') return res.status(404).json({error:'Not found'});
    if(req.path.startsWith('/api/')) return res.status(404).json({error:'Not found'});
    const known=['/videos','/shorts','/series','/playlists','/watch','/live','/about','/search','/my-list','/paid','/posts','/app','/login','/signup','/forgot-password','/reset-password','/code'];
    if(known.some(p=>req.path===p||req.path.startsWith(p+'/'))) return res.redirect(`/#${req.path}${req.url.includes('?')?'?'+req.url.split('?')[1]:''}`);
    res.sendFile(path.join(ROOT,'dist/index.html'));
  });
  return {app,server,db,catalog,auth};
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const {server} = await createApp();
  const port=Number(process.env.PORT||5000); server.listen(port,'0.0.0.0',()=>console.log(`HNS TV is running: http://localhost:${port}`));
}
