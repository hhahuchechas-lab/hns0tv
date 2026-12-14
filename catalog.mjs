import fs from 'node:fs';
import path from 'node:path';

export const CHANNEL_ID = 'UCzaQc45tPhPzy0Wp61-r5WQ';
export const CHANNEL_URL = 'https://www.youtube.com/@HNStvIslamic';
const normalize = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const skeleton = (s) => normalize(s).replace(/[aeiouy\s-]/g, '');
export function matcher(q) { const terms = normalize(q).split(' ').filter(Boolean); return (text) => { const n = normalize(text), sk = skeleton(text); return terms.length > 0 && terms.every(t => n.includes(t) || (t.length >= 4 && skeleton(t).length >= 3 && sk.includes(skeleton(t)))); }; }

export function createCatalog(file = 'hnstv-web/data/channel.json') {
    let data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let last = 0;
  const get = () => data;
  const save = () => fs.writeFileSync(file, JSON.stringify(data, null, 1));
  const refresh = async () => {
    if (Date.now() - last < 900000) return [];
    last = Date.now();
    try {
      const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`, { signal: AbortSignal.timeout(15000) });
      const xml = await res.text(); const added = [], known = new Set(data.videos.map(v => v.id));
      for (const e of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
        const id = e[1].match(/<yt:videoId>([^<]+)/)?.[1]; if (!id) continue;
        const title = e[1].match(/<title>([^<]+)/)?.[1] || 'HNS TV';
        const date = e[1].match(/<published>([^<]+)/)?.[1]; const views = Number(e[1].match(/<media:statistics[^>]+views="(\d+)"/)?.[1] || 0);
        const old = data.videos.find(v => v.id === id);
        if (old) { old.date = date || old.date; old.views = Math.max(old.views || 0, views); }
        else if (!known.has(id)) { const v = { id, title, clean: title, kind: 'video', views, date, duration: '', topics: [] }; data.videos.unshift(v); added.push(v); known.add(id); }
      }
      if (added.length) save();
      return added;
    } catch { return []; }
  };
  const refreshAll = async () => { data = await refreshChannel(data); save(); return data; };
  return { get, refresh, refreshAll, save };
}
