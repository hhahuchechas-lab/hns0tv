import fs from 'node:fs';

const CHANNEL = 'https://www.youtube.com/@HNStvIslamic';
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9', Cookie: 'CONSENT=YES+cb; SOCS=CAI' };
const find = (obj,key,out=[]) => { if (Array.isArray(obj)) obj.forEach(v=>find(v,key,out)); else if(obj && typeof obj==='object') for(const [k,v] of Object.entries(obj)){if(k===key)out.push(v);find(v,key,out);} return out; };
const text = (t) => typeof t==='string' ? t : t?.simpleText || t?.content || (t?.runs||[]).map(r=>r.text||'').join('');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60);
const views = (s) => { const m=String(s||'').replace(/,/g,'').match(/([\d.]+)\s*([KMB])?/i); return m ? Math.round(Number(m[1])*({K:1000,M:1e6,B:1e9}[(m[2]||'').toUpperCase()]||1)) : 0; };
const clean = (s) => String(s||'').replace(/https?:\/\/\S+/g,' ').replace(/#[^\s#]*/g,' ').replace(/[\[\]“”"]/g,' ').replace(/\s+/g,' ').trim() || 'HNS TV';
const estimateDate = (s) => { const m=String(s||'').match(/(\d+)\s*(second|minute|hour|day|week|month|year|sec|min|h|d|w|mo|y)/i); if(!m)return undefined; const n=Number(m[1]),u=m[2].toLowerCase(),ms=/year|^y$/.test(u)?365*864e5:/month|^mo$/.test(u)?30*864e5:/week|^w$/.test(u)?7*864e5:/day|^d$/.test(u)?864e5:/hour|^h$/.test(u)?36e5:/minute|^min$/.test(u)?6e4:1000; return new Date(Date.now()-n*ms).toISOString(); };

async function page(url) {
  const html = await (await fetch(url,{headers:HEADERS,signal:AbortSignal.timeout(20000)})).text();
  const m=html.match(/var ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s) || html.match(/window\["ytInitialData"\]\s*=\s*(\{.*?\});/s);
  if(!m) throw new Error('Channel data unavailable');
  return {data:JSON.parse(m[1]),version:html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1]||'2.20250101.00.00',visitor:html.match(/"VISITOR_DATA":"([^"]+)"/)?.[1]||''};
}
async function browse(token,ver,visitor) { const r=await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false',{method:'POST',headers:{...HEADERS,'Content-Type':'application/json'},body:JSON.stringify({context:{client:{clientName:'WEB',clientVersion:ver,hl:'en',gl:'US',visitorData:visitor}},continuation:token}),signal:AbortSignal.timeout(20000)}); return r.json(); }
function parseItems(items) { const out=[]; let token=''; for(const it of items||[]){if(it.continuationItemRenderer){token=it.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token||'';continue;}const c=it.richItemRenderer?.content||it;if(c.videoRenderer){const v=c.videoRenderer;out.push({id:v.videoId,title:text(v.title),views:views(text(v.viewCountText)),duration:text(v.lengthText),published:text(v.publishedTimeText)});}else if(c.shortsLockupViewModel){const v=c.shortsLockupViewModel;out.push({id:v.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId,title:v.overlayMetadata?.primaryText?.content||'',views:views(v.overlayMetadata?.secondaryText?.content),duration:''});}else if(c.lockupViewModel){const v=c.lockupViewModel,md=v.metadata?.lockupMetadataViewModel,rows=(md?.metadata?.contentMetadataViewModel?.metadataRows||[]).flatMap(r=>(r.metadataParts||[]).map(p=>p.text?.content||''));out.push({id:v.contentId,title:md?.title?.content||'',views:views(rows[0]),published:rows[1]||'',duration:find(v,'thumbnailBadgeViewModel').map(x=>x.text).find(t=>/\d+:\d+/.test(t||''))||''});}} return {out:out.filter(v=>v.id),token}; }
async function tab(name) { const p=await page(`${CHANNEL}/${name}`);const tabs=p.data.contents?.twoColumnBrowseResultsRenderer?.tabs||[];const selected=tabs.find(t=>t.tabRenderer?.selected)?.tabRenderer;const grid=selected?.content?.richGridRenderer; if(!grid)return [];let {out,token}=parseItems(grid.contents);for(let i=0;token&&i<30;i++){const j=await browse(token,p.version,p.visitor);const next=parseItems(find(j,'continuationItems').flat());if(!next.out.length)break;out.push(...next.out);token=next.token;}return out; }
export async function refreshChannel(previous) {
  const result=structuredClone(previous);const [videos,shorts,streams]=await Promise.allSettled([tab('videos'),tab('shorts'),tab('streams')]);
  const known=new Map(result.videos.map(v=>[v.id,v]));
  for(const [i,kind] of [[videos,'video'],[shorts,'short'],[streams,'live']]) if(i.status==='fulfilled') for(const v of i.value){const old=known.get(v.id);known.set(v.id,{...old,...v,clean:clean(v.title),kind,topics:old?.topics||[]});}
  result.videos=[...known.values()];
  try { const p=await page(`${CHANNEL}/playlists`);const list=find(p.data,'lockupViewModel').filter(v=>v.contentType==='LOCKUP_CONTENT_TYPE_PLAYLIST');for(const v of list){const id=v.contentId,md=v.metadata?.lockupMetadataViewModel;const old=result.series.find(s=>s.id===id);const title=md?.title?.content||old?.title||'';if(!old){result.series.push({id,slug:slug(title)||id,name:title,title,urdu:'',emoji:'📺',description:'',thumb:find(v,'sources').flat().at(-1)?.url||'',video_ids:[]});}} } catch {}
  for(const s of result.series){try{const ids=await playlist(s.id);if(ids.length)s.video_ids=ids;}catch{}}
  try { const p=await page(`${CHANNEL}/posts`); const posts=find(p.data,'backstagePostThreadRenderer').map(t=>{const v=t.post?.backstagePostRenderer||{};const textValue=(v.contentText?.runs||[]).map(r=>r.text||'').join('');return {id:v.postId,text:textValue,images:find(v,'backstageImageRenderer').map(i=>i.image?.thumbnails?.at(-1)?.url).filter(Boolean),video_ids:[...new Set(textValue.match(/(?:youtu\.be\/|v=)([\w-]{11})/g)||[])].map(s=>s.split(/\/|=/).at(-1)),votes:views(text(v.voteCount)),published:text(v.publishedTimeText)};}).filter(p=>p.id);if(posts.length)result.posts=posts; } catch {}
  result.generated_at=new Date().toISOString();return result;
}

if(process.argv[1] && process.argv[1].endsWith('youtube.mjs')) {const file='hnstv-web/data/channel.json';const d=JSON.parse(fs.readFileSync(file,'utf8'));const next=await refreshChannel(d);fs.writeFileSync(file,JSON.stringify(next,null,1));console.log(`Updated ${next.videos.length} videos and ${next.series.length} series`);}
