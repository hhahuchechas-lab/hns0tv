/* =============================================================================
   core.js — website ka "dimagh": data, helper functions, router, saved list, toast
   ============================================================================= */

/* --- Website ki likhai (Urdu/Roman) — yahan se badal sakte hain --- */
export const SITE = {
  name: "HNS TV",
  tagline: "اسلام اور علم کی روشنی میں آپ کا چینل",
  motto: "علم روشنی ہے، اور روشنی ہر دل تک پہنچنی چاہیے",
  about:
    "ہمارا مقصد ہے علمِ دین اور دنیاوی علم کو آسان اور سمجھنے کے قابل انداز میں آپ تک پہنچانا۔ ہمارا ماننا ہے کہ علم روشنی ہے، اور روشنی ہر دل تک پہنچنی چاہیے۔ سبسکرائب کریں اور اسلامی و علمی سفر میں ہمارے ساتھ شامل ہوں۔",
  mission: [
    { icon: "📖", urdu: "اسلامی تعلیمات", roman: "Islami Taleemat" },
    { icon: "🕌", urdu: "عبادات کی وضاحت", roman: "Ibadaat ki Wazahat" },
    { icon: "🧠", urdu: "علمی مضامین، تاریخ اور معلوماتی موضوعات", roman: "Ilmi Mazameen & Tareekh" },
    { icon: "🌟", urdu: "اخلاقی تربیت اور روحانی رہنمائی", roman: "Akhlaqi Tarbiyat & Roohani Rehnumai" },
  ],
  scholars: [
    { name: "Mufti Muhammad Arif Naqshbandi Shazli", role: "Bayanat, Hizbul Bahr, Tasawwuf & Wazaif", search: "Arif Naqshbandi" },
    { name: "Mufti Muhammad Ali Checha", role: "Amal-e-Hubb, Mazmoon Naveesi & Podcast", search: "Ali Checha" },
    { name: "Syed Noor Zaman Naqshbandi Shazli", role: "Islahi wa Roohani Bayanat", search: "Noor Zaman" },
    { name: "Allama Syed Shah Zaman Hashmi", role: "Roohani Ijtima", search: "Shah Zaman" },
    { name: "Syed Ibrahim Hashmi Naqshbandi Shazli", role: "Muraqba & Ism-e-Zat", search: "Ibrahim Hashmi" },
  ],
  features: [
    "Islamic Videos, Bayanat & Shorts — Bilkul FREE",
    "Hizbul Bahr, Kashf, Istikhara jaisi Mukammal Series",
    "Mufti Muhammad Arif Naqshbandi Shazli ke Bayanat",
    "Tasawwuf, Zikr, Wazaif aur Roohani Rehnumai",
    "Live Q&A — Aap ke Sawalat, Hamare Jawabat",
    "Students ke liye Urdu Mazmoon Naveesi Lectures",
    "24/7 Available — Har Ghar, Har Mobile par",
  ],
};

/* =============================================================================
   DATA (JavaScript se aata hai — window.HNSTV.data)
   ============================================================================= */
export const state = {
  mode: "static", // "server" = JavaScript (Node.js) par, "static" = bina server ke (preview / Android app)
  shell: "web", // "web" = browser / install ki hui app, "android" = HNS TV Android app (APK) ke andar
  apk: "", // Android app (APK) download ka link
  source: null, // 💻 Source Code page ki files (sirf preview website par)
  user: null, // public account fields only (id, name, email — never passwords)
  mailConfigured: false,
  paidCourses: [],
  icons: {},
  channel: {},
  videos: [],
  map: new Map(),
  series: [],
  topics: [],
  posts: [],
  images: {},
  generatedAt: "",
};

export function initData(cfg) {
  const d = cfg.data || {};
  state.mode = cfg.mode === "server" ? "server" : "static";
  state.shell = cfg.shell === "android" ? "android" : "web";
  state.apk = cfg.apk || "";
  state.source = cfg.source || null;
  state.icons = cfg.icons || {};
  state.posts = d.posts || [];
  state.paidCourses = cfg.paid_courses || [];
  state.channel = d.channel || {};
  state.series = d.series || [];
  state.topics = d.topics || [];
  state.generatedAt = d.generated_at || "";
  state.images = Object.assign(
    { logo: state.channel.avatar || "/static/images/logo.svg", banner: state.channel.banner || "/static/images/hero.jpg", hero: "/static/images/hero.jpg" },
    cfg.images || {},
  );
  setVideos(d.videos || []);
}

export function setVideos(list) {
  state.videos = list;
  state.map = new Map(list.map((v) => [v.id, v]));
}

export const links = {
  get channel() { return state.channel.url || "https://www.youtube.com/@HNStvIslamic"; },
  get subscribe() { return `${links.channel}?sub_confirmation=1`; },
  get videos() { return `${links.channel}/videos`; },
  get shorts() { return `${links.channel}/shorts`; },
  get playlists() { return `${links.channel}/playlists`; },
  get live() { return `${links.channel}/live`; },
  get community() { return `${links.channel}/posts`; },
};

/* =============================================================================
   HELPERS
   ============================================================================= */
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** HTML mein text daalne se pehle hamesha esc() — security ke liye */
export const esc = (s = "") => String(s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
export const hasUrdu = (s = "") => /[\u0600-\u06FF]/.test(s);
export const titleOf = (v) => (v && (v.clean || v.title)) || "HNS TV Video";

export function formatViews(n) {
  if (!n) return "New";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M views`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "")}K views`;
  return `${n} ${n === 1 ? "view" : "views"}`;
}

export const parseDate = (d) => new Date(d && d.length === 10 ? `${d}T12:00:00Z` : d);

export function timeAgo(date) {
  if (!date) return "";
  const diff = (Date.now() - parseDate(date).getTime()) / 1000;
  if (!Number.isFinite(diff) || diff < 60) return "just now";
  const units = [[31536000, "year"], [2592000, "month"], [604800, "week"], [86400, "day"], [3600, "hour"], [60, "minute"]];
  for (const [secs, unit] of units) {
    const v = Math.floor(diff / secs);
    if (v >= 1) return `${v} ${unit}${v > 1 ? "s" : ""} ago`;
  }
  return "just now";
}

export const isRecent = (date, days = 14) => !!date && Date.now() - parseDate(date).getTime() < days * 86400000;

export const durationToSec = (d) =>
  d ? String(d).split(":").map(Number).reduce((acc, n) => acc * 60 + (Number.isFinite(n) ? n : 0), 0) : 0;

export function formatTotal(sec) {
  if (!sec) return "";
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h ? `${h}h ${m}m` : `${Math.max(m, 1)} min`;
}

export const thumb = (id, q = "hq") =>
  `https://i.ytimg.com/vi/${id}/${{ max: "maxresdefault", mq: "mqdefault", sd: "sddefault" }[q] || "hqdefault"}.jpg`;
export const shortThumb = (id) => `https://i.ytimg.com/vi/${id}/oardefault.jpg`;
export const ytUrl = (v) => (v.kind === "short" ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`);
export const embedUrl = (id, autoplay = true) =>
  `https://www.youtube.com/embed/${id}?autoplay=${autoplay ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`;

export const sortByDate = (list) => [...list].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
export const sortByViews = (list) => [...list].sort((a, b) => (b.views || 0) - (a.views || 0));

export function debounce(fn, ms = 150) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Naye RSS title ke liye halka sa saaf title (asal kaam JavaScript karta hai) */
export function cleanTitle(raw = "") {
  const t = raw
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/#[^\s#]*/g, " ")
    .replace(/[[\]]/g, " | ")
    .replace(/[“”"]/g, "")
    .replace(/\(\s*\)/g, " ")
    .replace(/\s*\|\s*(\|\s*)+/g, " | ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[|\-–—:.\s]+|[|\-–—:.\s]+$/g, "")
    .trim();
  return t.length >= 3 ? t : raw.trim() || "HNS TV Video";
}

/* --- Series / Topics --- */
export const findSeries = (slug) => state.series.find((s) => s.slug === slug || s.id === slug);
export const findTopic = (slug) => state.topics.find((t) => t.slug === slug);
export const seriesOfVideo = (id) => state.series.filter((s) => s.slug !== "all-videos" && s.video_ids.includes(id));

export function seriesStats(s) {
  const vids = s.video_ids.map((id) => state.map.get(id)).filter(Boolean);
  return {
    vids,
    totalSec: vids.reduce((a, v) => a + durationToSec(v.duration), 0),
    views: vids.reduce((a, v) => a + (v.views || 0), 0),
    latest: vids.reduce((a, v) => ((v.date || "") > a ? v.date : a), ""),
  };
}

export const seriesBlurb = (s) =>
  (s.description || "").replace(/#[^\s#]+/g, "").replace(/\*/g, "").replace(/\s+/g, " ").trim() ||
  `${s.name} — HNS TV ki mukammal series. ${s.video_ids.length} videos, bilkul free. Shuru se aakhir tak tarteeb se dekhein.`;

export function sortSeries(mode) {
  if (mode === "recommended") return state.series;
  const rows = state.series.map((s) => ({ s, ...seriesStats(s) }));
  if (mode === "popular") rows.sort((a, b) => b.views - a.views);
  else rows.sort((a, b) => b.latest.localeCompare(a.latest));
  return rows.map((r) => r.s);
}

export function countTopics() {
  const c = {};
  for (const v of state.videos) for (const t of v.topics || []) c[t] = (c[t] || 0) + 1;
  return c;
}

/* --- Search (Roman Urdu ki spelling ka farq bhi chal jata hai: bahr / bahar) --- */
const normalize = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const skeleton = (s) => normalize(s).replace(/[aeiouy\s-]/g, "");

export function matchText(q) {
  const terms = normalize(q).split(" ").filter(Boolean);
  return (text) => {
    if (!terms.length) return false;
    const t = normalize(text);
    const sk = skeleton(text);
    return terms.every((term) => {
      if (t.includes(term)) return true;
      const tsk = skeleton(term);
      return term.length >= 4 && tsk.length >= 3 && sk.includes(tsk);
    });
  };
}

export function searchAll(q) {
  if (!String(q || "").trim()) return { series: [], videos: [] };
  const m = matchText(q);
  return {
    series: state.series.filter((s) => m(`${s.name} ${s.title} ${s.urdu} ${s.slug}`)),
    videos: state.videos.filter((v) => m(`${v.title} ${v.clean}`)),
  };
}

/* =============================================================================
   LOCAL STORAGE — Meri List (saved), History (dekhi hui), Autoplay
   ============================================================================= */
const ls = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode */
    }
  },
};
const mem = { saved: ls.get("hnstv:saved", []), history: ls.get("hnstv:history", []), autoplay: ls.get("hnstv:autoplay", true) };
const listeners = new Set();
export const onStoreChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = (type) => listeners.forEach((fn) => fn(type));

export const saved = {
  list: () => mem.saved,
  has: (id) => mem.saved.includes(id),
  toggle(id) {
    mem.saved = mem.saved.includes(id) ? mem.saved.filter((x) => x !== id) : [id, ...mem.saved];
    ls.set("hnstv:saved", mem.saved);
    emit("saved");
    return mem.saved.includes(id);
  },
  clear() {
    mem.saved = [];
    ls.set("hnstv:saved", []);
    emit("saved");
  },
};

export const watched = {
  list: () => mem.history,
  has: (id) => mem.history.includes(id),
  add(id) {
    if (mem.history[0] === id) return;
    mem.history = [id, ...mem.history.filter((x) => x !== id)].slice(0, 200);
    ls.set("hnstv:history", mem.history);
    emit("history");
  },
  clear() {
    mem.history = [];
    ls.set("hnstv:history", []);
    emit("history");
  },
};

export const autoplay = {
  get: () => mem.autoplay,
  set(v) {
    mem.autoplay = !!v;
    ls.set("hnstv:autoplay", mem.autoplay);
    emit("autoplay");
  },
};

/* =============================================================================
   ROUTER — JavaScript server par asli URLs (/watch/ID), preview mein #/watch/ID
   ============================================================================= */
let HASH = true;
let onNavigate = () => {};
export function configureRouter(mode, handler) {
  HASH = mode !== "history";
  onNavigate = handler || onNavigate;
}
export const usingHash = () => HASH;
export const href = (path) => (HASH ? `#${path}` : path);

export function currentRoute() {
  const raw = HASH ? location.hash.slice(1) || "/" : location.pathname + location.search;
  const [p, q = ""] = raw.split("?");
  const path = p.startsWith("/") ? p : `/${p}`;
  const segments = path
    .split("/")
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  return { path, segments, query: new URLSearchParams(q) };
}

export function navigate(path) {
  if (HASH) {
    location.hash = path;
  } else {
    history.pushState({}, "", path);
    onNavigate();
  }
}

/** Redirect without adding a back-button loop (login → protected route). */
export function replaceRoute(path) {
  if (HASH) history.replaceState(null, "", `${location.pathname}${location.search}#${path}`);
  else history.replaceState(null, "", path);
}

export const siteUrl = (path) =>
  HASH ? `${location.origin}${location.pathname}#${path}` : `${location.origin}${path}`;

/** Share wala link — Android app ke andar website ka apna link nahi hota, is liye wahan YouTube ka link */
export const shareUrl = (path, youtubeLink = links.channel) => (state.shell === "android" ? youtubeLink : siteUrl(path));

/** Bahar ka link (YouTube app, WhatsApp…) — browser, install ki hui app aur Android app, sab mein chalta hai */
export function openExternal(url) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* =============================================================================
   TOAST (chhota message) & COPY
   ============================================================================= */
let toastTimer;
export function toast(text) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

export async function copyText(text, message = "Link copy ho gaya ✅") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {
      /* ignore */
    }
    ta.remove();
  }
  toast(message);
}

/* =============================================================================
   NAYI VIDEOS — server par JavaScript (/api/latest), preview mein YouTube RSS
   ============================================================================= */
export async function refreshLatest() {
  let added = [];
  let updated = [];
  try {
    if (state.mode === "server") {
      const res = await fetch("/api/latest");
      if (!res.ok) throw new Error("latest failed");
      const j = await res.json();
      added = j.added || [];
      updated = j.updated || [];
    } else {
      const feed = `https://www.youtube.com/feeds/videos.xml?channel_id=${state.channel.id}`;
      const res = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed)}`);
      const j = await res.json();
      if (j.status !== "ok") throw new Error("rss failed");
      for (const it of j.items || []) {
        const id = (String(it.link).match(/(?:v=|shorts\/)([\w-]{11})/) || [])[1];
        if (!id) continue;
        const date = `${String(it.pubDate).replace(" ", "T")}Z`;
        const old = state.map.get(id);
        if (old) {
          if (old.date !== date) updated.push({ ...old, date });
        } else {
          added.push({ id, title: it.title, clean: cleanTitle(it.title), kind: it.link.includes("/shorts/") ? "short" : "video", views: 0, date, duration: "", topics: [] });
        }
      }
    }
  } catch {
    return { added: [], updated: [] };
  }
  if (added.length || updated.length) {
    const upd = new Map(updated.map((u) => [u.id, u]));
    const fresh = added.filter((a) => !state.map.has(a.id));
    setVideos([...fresh, ...state.videos.map((v) => (upd.has(v.id) ? { ...v, ...upd.get(v.id) } : v))]);
    added = fresh;
  }
  return { added, updated };
}

/* =============================================================================
   SAWAL / JAWAB (sirf JavaScript server par)
   ============================================================================= */
export async function loadQuestions(videoId) {
  const res = await fetch(`/api/questions?video=${encodeURIComponent(videoId)}`);
  if (!res.ok) throw new Error("load failed");
  return res.json();
}

export async function sendQuestion(payload) {
  const res = await fetch("/api/questions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Sawal nahi bheja ja saka");
  return j;
}

/* =============================================================================
   MOBILE APP (PWA) — "Install" button aur Home screen par HNS TV ka icon
   ============================================================================= */
const UA = navigator.userAgent || "";
export const device = {
  ios: /iphone|ipad|ipod/i.test(UA) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
  android: /android/i.test(UA),
  mobile: /android|iphone|ipad|ipod|mobile/i.test(UA),
  standalone: () =>
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true,
};

let installEvent = null;
const installListeners = new Set();
const installChanged = () => installListeners.forEach((fn) => fn());

export const pwa = {
  /** Browser "Install" ka popup dikhane ke liye tayyar hai? (Android Chrome / Computer) */
  canPrompt: () => !!installEvent,
  /** App ke andar chal rahe hain? (install ki hui app ya Android APK) */
  installed: () => state.shell === "android" || device.standalone(),
  onChange(fn) {
    installListeners.add(fn);
    return () => installListeners.delete(fn);
  },
  async prompt() {
    if (!installEvent) return "unavailable";
    const e = installEvent;
    installEvent = null;
    e.prompt();
    const choice = await e.userChoice.catch(() => ({ outcome: "dismissed" }));
    installChanged();
    return choice.outcome;
  },
};

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault(); // Chrome ka chhota banner nahi — hamara apna "Install" button dikhega
  installEvent = e;
  installChanged();
});
window.addEventListener("appinstalled", () => {
  installEvent = null;
  installChanged();
  toast("✅ HNS TV App aap ke mobile mein install ho gayi!");
});

/** Manifest + Service Worker + iPhone icon — website ko "install hone wali app" banata hai */
export async function setupPWA() {
  if (state.shell !== "web") return;
  if (state.icons.apple && !document.querySelector('link[rel="apple-touch-icon"]')) {
    const l = document.createElement("link");
    l.rel = "apple-touch-icon";
    l.href = state.icons.apple;
    document.head.appendChild(l);
  }
  const secure = location.protocol === "https:" || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if ("serviceWorker" in navigator && secure) {
    navigator.serviceWorker.register(state.mode === "server" ? "/sw.js" : "sw.js").catch(() => {});
  }
  // JavaScript server khud /manifest.webmanifest deta hai; baqi jagah file na mile to yahin bana dete hain
  if (state.mode === "server" || !secure || typeof URL.createObjectURL !== "function") return;
  let link = document.querySelector('link[rel="manifest"]');
  try {
    const res = link ? await fetch(link.href, { cache: "no-store" }) : null;
    if (res && res.ok && !(res.headers.get("content-type") || "").includes("text/html")) return;
  } catch {
    /* manifest file nahi mili */
  }
  const start = location.href.split("#")[0].split("?")[0];
  const manifest = {
    name: "HNS TV — Islamic Knowledge & Spirituality",
    short_name: "HNS TV",
    start_url: start,
    scope: start.replace(/[^/]*$/, ""),
    display: "standalone",
    background_color: "#040a1c",
    theme_color: "#0a1633",
    icons: [
      state.icons.icon192 && { src: state.icons.icon192, sizes: "192x192", type: "image/png", purpose: "any" },
      state.icons.icon512 && { src: state.icons.icon512, sizes: "512x512", type: "image/png", purpose: "any" },
    ].filter(Boolean),
  };
  if (!link) {
    link = document.createElement("link");
    link.rel = "manifest";
    document.head.appendChild(link);
  }
  link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }));
}
