/* =============================================================================
   components.js — chhote chhote UI tukre: cards, buttons, player, shorts popup,
   sawal/jawab. Har function HTML (string) wapas karta hai.
   ============================================================================= */
import { icon } from "./icons.js";
import {
  SITE, state, links, esc, href, titleOf, formatViews, timeAgo, isRecent, thumb, shortThumb, ytUrl, embedUrl,
  hasUrdu, watched, saved, autoplay, seriesStats, seriesBlurb, formatTotal, toast, copyText, loadQuestions, sendQuestion,
  openExternal, navigate,
} from "./core.js";

/* --- Image (YouTube thumbnail na mile to doosri try karta hai) --- */
export const img = (srcs, alt = "", cls = "", eager = false) => {
  const list = srcs.filter(Boolean);
  return `<img src="${esc(list[0] || "")}"${list.length > 1 ? ` data-fallback="${esc(list.slice(1).join("|"))}"` : ""} alt="${esc(alt)}"${cls ? ` class="${cls}"` : ""} loading="${eager ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer">`;
};

/* --- Buttons --- */
export const subscribeBtn = (label = "Subscribe", cls = "") =>
  `<a href="${links.subscribe}" target="_blank" rel="noopener" class="btn btn-red ${cls}">${icon("youtube")} ${esc(label)}</a>`;

export const saveButton = (id) => {
  const on = saved.has(id);
  return `<button type="button" class="btn ${on ? "btn-navy" : "btn-soft"}" data-action="save" data-id="${esc(id)}">${icon(on ? "bookmark-check" : "bookmark")} ${on ? "Saved" : "Save"}</button>`;
};

export const autoplaySwitch = (label = "Autoplay") =>
  `<button type="button" class="switch-btn" data-action="autoplay" aria-pressed="${autoplay.get()}">${icon("repeat")} ${esc(label)} <span class="switch"></span></button>`;

export function shareButtons(url, title, compact = false) {
  const text = encodeURIComponent(`${title}\n${url}`);
  const c = compact ? " btn-round" : "";
  return `<div class="share">
    <a class="btn btn-wa${c}" href="https://wa.me/?text=${text}" target="_blank" rel="noopener" title="WhatsApp par share karein">${icon("whatsapp")}${compact ? "" : " WhatsApp"}</a>
    <a class="btn btn-fb${c}" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener" title="Facebook par share karein">${icon("facebook")}${compact ? "" : " Facebook"}</a>
    <button type="button" class="btn btn-soft${c}" data-action="copy" data-url="${esc(url)}" title="Link copy karein">${icon("copy")}${compact ? "" : " <span>Copy Link</span>"}</button>
    ${compact ? "" : `<button type="button" class="btn btn-soft only-touch" data-action="share" data-url="${esc(url)}" data-title="${esc(title)}">${icon("share-2")} Share</button>`}
  </div>`;
}

/* --- Section ka heading (muft.pk jaisa) --- */
export function sectionHeader({ title, highlight = "", subtitle = "", action = "" }) {
  return `<div class="section-head">
    <div>
      <h2 class="section-title">${title}${highlight ? ` <span class="hl">${highlight}</span>` : ""}</h2>
      ${subtitle ? `<p class="section-sub">${subtitle}</p>` : ""}
    </div>
    ${action}
  </div>`;
}

export const viewAll = (path, label = "View All") => `<a class="view-all" href="${href(path)}">${esc(label)} <span aria-hidden="true">→</span></a>`;

/* --- Pills: Recommended / Popular / Recently Added --- */
export function pills(name, options, value) {
  return `<div class="pills" data-pills="${name}">${options
    .map(
      (o) =>
        `<button type="button" class="pill${o.value === value ? " active" : ""}" data-value="${o.value}">${o.icon ? icon(o.icon) : ""}${esc(o.label)}${o.count != null ? `<span class="pill-count">${o.count}</span>` : ""}</button>`,
    )
    .join("")}</div>`;
}

export function bindPills(root, name, onChange) {
  const box = root.querySelector(`[data-pills="${name}"]`);
  if (!box) return;
  box.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-value]");
    if (!btn || btn.classList.contains("active")) return;
    box.querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p === btn));
    onChange(btn.dataset.value);
  });
}

export function pageHero(eyebrow, title, subtitle = "", extra = "") {
  return `<div class="page-hero">
    <div class="glow glow-a"></div><div class="glow glow-b"></div>
    <div class="container page-hero-inner">
      <p class="eyebrow">${esc(eyebrow)}</p>
      <h1 class="page-hero-title">${title}</h1>
      ${subtitle ? `<p class="page-hero-sub">${subtitle}</p>` : ""}
      ${extra}
    </div>
  </div>`;
}

export const emptyState = (emoji, title, text = "", action = "") =>
  `<div class="empty"><div class="empty-icon">${emoji}</div><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}${action ? `<div class="empty-action">${action}</div>` : ""}</div>`;

/* =============================================================================
   CARDS
   ============================================================================= */
export function videoCard(v) {
  const title = titleOf(v);
  return `<a class="card vcard" href="${href(`/watch/${v.id}`)}">
    <div class="thumb">
      ${img([thumb(v.id, "hq"), thumb(v.id, "mq")], title)}
      <span class="vcard-play"><span>${icon("play", "fill")}</span></span>
      <div class="badges"><span class="badge-free">Free</span>${isRecent(v.date) ? `<span class="badge-new">New</span>` : ""}${v.kind === "live" ? `<span class="badge-live">${icon("radio")} Live Replay</span>` : ""}</div>
      ${v.duration ? `<span class="duration">${esc(v.duration)}</span>` : ""}
      ${watched.has(v.id) ? `<span class="watched-tag">${icon("circle-check")} Dekh li</span>` : ""}
    </div>
    <div class="vcard-body">
      <h3 dir="auto" class="vcard-title clamp-2${hasUrdu(title) ? " is-urdu" : ""}">${esc(title)}</h3>
      <p class="vcard-meta">${icon("eye")}<span>${formatViews(v.views)}</span>${v.date ? `<span class="dot">•</span><span>${timeAgo(v.date)}</span>` : ""}</p>
    </div>
  </a>`;
}

export function shortCard(v, index) {
  const title = titleOf(v);
  return `<button type="button" class="scard" data-short-index="${index}" aria-label="${esc(title)}">
    ${img([shortThumb(v.id), thumb(v.id, "hq")], title)}
    <span class="scard-tag">Short</span>
    <span class="scard-play">${icon("play", "fill")}</span>
    <span class="scard-body">
      <span dir="auto" class="scard-title clamp-2">${esc(title)}</span>
      <span class="scard-views">${icon("eye")} ${formatViews(v.views)}</span>
    </span>
  </button>`;
}

/** Shorts ki list — click karne par popup player khulta hai */
export function shortsGrid(list, allIds = list.map((v) => v.id), cls = "grid grid-shorts") {
  return `<div class="${cls}" data-shorts="${allIds.join(",")}">${list.map((v) => shortCard(v, allIds.indexOf(v.id))).join("")}</div>`;
}

export function seriesCard(s) {
  const { views, totalSec } = seriesStats(s);
  const total = s.video_ids.length;
  const done = s.video_ids.filter((id) => watched.has(id)).length;
  const pct = Math.round((done / Math.max(total, 1)) * 100);
  return `<a class="card series-card" href="${href(`/series/${s.slug}`)}">
    <div class="thumb series-thumb">
      ${img([s.thumb, thumb(s.video_ids[0], "hq")], s.name)}
      <div class="series-count">${icon("list-video")}<b>${total}</b><span>Videos</span></div>
      <span class="free-tag">Free</span>
      <span class="series-play">${icon("play", "fill")}</span>
    </div>
    <div class="series-body">
      <p class="series-urdu"><span>${s.emoji}</span><span class="naskh">${esc(s.urdu)}</span></p>
      <h3 class="series-title clamp-2">${esc(s.name)}</h3>
      <p class="series-desc clamp-3" dir="auto">${esc(seriesBlurb(s))}</p>
      ${done ? `<div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div><p class="progress-text">${done}/${total} dekh li (${pct}%)</p>` : ""}
      <div class="series-foot">
        ${totalSec ? `<span>${icon("clock")} ${formatTotal(totalSec)}</span>` : ""}
        <span>${icon("eye")} ${formatViews(views)}</span>
        <span class="series-go">${done ? "Continue" : "Start"} ${icon("arrow-right")}</span>
      </div>
    </div>
  </a>`;
}

/** Chhoti line wali video (Up Next / Episodes list) */
export function videoRow(v, link, { index, active = false, seen = false } = {}) {
  const title = titleOf(v);
  const num = index === undefined ? "" : `<span class="row-index${seen && !active ? " seen" : ""}">${active ? icon("play", "fill") : seen ? icon("circle-check") : index}</span>`;
  return `<a class="row${active ? " active" : ""}" href="${link}">
    ${num}
    <div class="row-thumb">
      ${img([thumb(v.id, "mq")], title)}
      ${v.duration ? `<span class="row-dur">${esc(v.duration)}</span>` : ""}
      ${v.kind === "short" ? `<span class="row-short">Short</span>` : ""}
    </div>
    <div class="row-body">
      <h4 dir="auto" class="row-title clamp-2${hasUrdu(title) ? " is-urdu" : ""}">${esc(title)}</h4>
      <p class="row-meta">${formatViews(v.views)}${v.date ? ` • ${timeAgo(v.date)}` : ""}</p>
    </div>
  </a>`;
}

export function subscribeCTA() {
  return `<div class="container"><div class="cta">
    ${img([state.images.banner], "", "cta-bg")}
    <div class="cta-shade"></div>
    <div class="cta-inner">
      <div>
        <p class="cta-urdu" dir="rtl">سبسکرائب کریں اور اسلامی و علمی سفر میں ہمارے ساتھ شامل ہوں</p>
        <h2 class="cta-title">HNS TV Family ka <span class="text-gradient">Hissa Banein</span></h2>
        <p class="cta-meta"><span>${icon("users")} ${esc(state.channel.subscribers || "")}+ subscribers</span><span>${icon("bell")} Bell icon dabayein — nayi video ki notification paayein</span></p>
      </div>
      ${subscribeBtn("Subscribe — It's Free", "btn-lg")}
    </div>
  </div></div>`;
}

/* =============================================================================
   SAWAL POOCHEIN (muft.pk ke "Question Asked by Students" jaisa)
   ============================================================================= */
export function askBox(v) {
  const server = state.mode === "server";
  return `<section class="card ask" data-ask="${esc(v.id)}" data-kind="${esc(v.kind)}">
    <div class="ask-head">
      <span class="ask-icon">${icon("message-circle")}</span>
      <div>
        <h3>Apna Sawal Poochein</h3>
        <p>${server ? "Is video ke baare mein sawal likhein — HNS TV team in sha Allah yahin jawab degi." : "Sawal likhein — hum copy kar ke YouTube video khol denge, wahan comment mein paste kar dein."}</p>
      </div>
    </div>
    <form class="ask-form">
      <input name="name" maxlength="60" placeholder="Aap ka naam (optional)" autocomplete="name">
      <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <textarea name="question" dir="auto" rows="3" maxlength="1000" placeholder="Apna sawal yahan likhein… / اپنا سوال یہاں لکھیں" required></textarea>
      <button type="submit" class="btn btn-navy">${icon("send")} ${server ? "Sawal Bhejein" : "Copy & YouTube par Bhejein"}</button>
    </form>
    ${server ? `<div class="qa-list" aria-live="polite"><p class="muted small">Sawalat load ho rahe hain…</p></div>` : `<p class="ask-note">ℹ️ Preview: your question will be copied so you can paste it in YouTube comments.</p>`}
  </section>`;
}

function qaItem(q) {
  const name = q.name || "Guest";
  return `<article class="qa">
    <p class="qa-head"><span class="qa-avatar">${esc(name.trim().charAt(0) || "G")}</span><span class="qa-name">${esc(name)}</span><span class="qa-time">${timeAgo(q.created_at)}</span></p>
    <p class="qa-text" dir="auto">${esc(q.question)}</p>
    ${q.answer ? `<div class="qa-answer"><p class="qa-answer-label">${icon("check")} HNS TV ka jawab</p><p class="qa-text" dir="auto">${esc(q.answer)}</p></div>` : `<p class="qa-pending">Jawab ka intezar hai…</p>`}
  </article>`;
}

export function mountAsk(root) {
  const box = root.querySelector("[data-ask]");
  if (!box) return;
  const vid = box.dataset.ask;
  const kind = box.dataset.kind;
  const list = box.querySelector(".qa-list");
  const form = box.querySelector("form");
  const button = form.querySelector("button[type=submit]");
  let items = [];
  const draw = () => {
    if (!list) return;
    list.innerHTML = items.length
      ? `<p class="qa-list-title">Sawalat (${items.length})</p>${items.map(qaItem).join("")}`
      : `<p class="muted small">Abhi tak koi sawal nahi — pehla sawal aap poochein!</p>`;
  };
  if (state.mode === "server") {
    loadQuestions(vid)
      .then((rows) => {
        items = rows;
        draw();
      })
      .catch(() => {
        if (list) list.innerHTML = `<p class="muted small">Sawalat load nahi ho sake.</p>`;
      });
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const question = String(fd.get("question") || "").trim();
    const name = String(fd.get("name") || "").trim();
    if (!question) return;
    if (state.mode === "server") {
      button.disabled = true;
      try {
        const q = await sendQuestion({ video: vid, name, question, website: fd.get("website") });
        form.reset();
        if (q && q.id) {
          items = [q, ...items];
          draw();
        }
        toast("Shukriya! Aap ka sawal bhej diya gaya ✅");
      } catch (err) {
        toast(`⚠️ ${err.message}`);
      } finally {
        button.disabled = false;
      }
    } else {
      await copyText(`${question}${name ? `\n— ${name}` : ""}`, "Sawal copy ho gaya ✅ — YouTube comment mein paste karein");
      openExternal(ytUrl({ id: vid, kind }));
      form.reset();
    }
  });
}

/* =============================================================================
   YOUTUBE PLAYER — video khatam hone par agla episode khud chalta hai
   ============================================================================= */
let ytApi = null;
function loadYouTubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (ytApi) return ytApi;
  ytApi = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return ytApi;
}

const PLAYER_ERRORS = {
  2: "Video ka pata ghalat hai.",
  5: "Is browser mein yeh video nahi chal saki.",
  100: "Yeh video YouTube par mojood nahi (private ya delete ho chuki hai).",
  101: "Channel ne is video ko sirf YouTube par dekhne ki ijazat di hai.",
  150: "Channel ne is video ko sirf YouTube par dekhne ki ijazat di hai.",
  153: "Yeh video yahan nahi chal saki — YouTube par dekhein.",
};

/** Video na chal sake to: tasveer + wajah + "YouTube par dekhein" button (mobile par YouTube app khulti hai) */
export function playerFallback(videoId, kind = "video", message = "") {
  return `<div class="player-fallback">
    ${img([thumb(videoId, "hq")], "", "pf-bg")}
    <div class="pf-box">
      ${icon("circle-alert")}
      <p>${esc(message || "Yeh video yahan nahi chal saki.")}</p>
      <a class="btn btn-red" href="${ytUrl({ id: videoId, kind })}" target="_blank" rel="noopener">${icon("youtube")} YouTube par dekhein</a>
    </div>
  </div>`;
}

export function mountPlayer(el, videoId, { title = "HNS TV video", onEnded, onPlay, kind = "video", embed = true } = {}) {
  if (!el) return () => {};
  if (embed === false) {
    el.innerHTML = playerFallback(videoId, kind, PLAYER_ERRORS[101]);
    return () => {};
  }
  let player = null;
  let stopped = false;
  const destroy = () => {
    try {
      if (player && player.destroy) player.destroy();
    } catch {
      /* ignore */
    }
    player = null;
  };
  const fail = (code) => {
    if (stopped) return;
    stopped = true;
    destroy();
    el.innerHTML = playerFallback(videoId, kind, PLAYER_ERRORS[code]);
  };
  const fallback = () => {
    if (stopped || player) return;
    el.innerHTML = `<iframe src="${embedUrl(videoId)}" title="${esc(title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  };
  const timer = setTimeout(fallback, 7000);
  loadYouTubeApi().then((YT) => {
    if (stopped || el.querySelector("iframe")) return;
    clearTimeout(timer);
    const host = document.createElement("div");
    el.innerHTML = "";
    el.appendChild(host);
    const playerVars = { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1 };
    if (/^https?:$/.test(location.protocol)) playerVars.origin = location.origin;
    player = new YT.Player(host, {
      videoId,
      width: "100%",
      height: "100%",
      playerVars,
      events: {
        onStateChange: (e) => {
          if (e.data === 0 && onEnded) onEnded();
          if (e.data === 1 && onPlay) onPlay();
        },
        onError: (e) => setTimeout(() => fail(e.data), 0),
      },
    });
  });
  return () => {
    stopped = true;
    clearTimeout(timer);
    destroy();
  };
}

/* =============================================================================
   SHORTS POPUP PLAYER — swipe / arrow keys se agla-pichla short
   ============================================================================= */
const sh = { ids: [], index: 0, open: false };

export function openShorts(ids, index = 0) {
  if (!ids.length) return;
  if (!state.user) {
    // Home previews stay public; playing a short requires an account.
    navigate(`/login?next=${encodeURIComponent(`/shorts?v=${ids[index] || ids[0]}`)}`);
    return;
  }
  sh.ids = ids;
  sh.index = Math.min(Math.max(index, 0), ids.length - 1);
  sh.open = true;
  document.body.classList.add("no-scroll");
  drawShort();
}

export function closeShorts() {
  const m = document.getElementById("shorts-modal");
  if (!m || !sh.open) return;
  sh.open = false;
  m.hidden = true;
  m.innerHTML = "";
  document.body.classList.remove("no-scroll");
}

function stepShort(d) {
  const i = Math.min(Math.max(sh.index + d, 0), sh.ids.length - 1);
  if (i !== sh.index) {
    sh.index = i;
    drawShort();
  }
}

function drawShort() {
  const m = document.getElementById("shorts-modal");
  if (!m) return;
  const id = sh.ids[sh.index];
  const v = state.map.get(id) || { id, kind: "short", views: 0 };
  const title = titleOf(v);
  const url = ytUrl({ id, kind: "short" });
  watched.add(id);
  m.hidden = false;
  m.innerHTML = `<button type="button" class="sm-close" data-sm="close" aria-label="Close">${icon("x")}</button>
    <div class="sm-wrap" data-sm="backdrop">
      <div class="sm-box">
        <div class="sm-video">${v.embed === false
          ? playerFallback(id, "short", PLAYER_ERRORS[101])
          : `<iframe src="https://www.youtube.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&loop=1&playlist=${id}" title="${esc(title)}" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`}</div>
        <div class="sm-info">
          <p dir="auto" class="clamp-2">${esc(title)}</p>
          <div class="sm-row">
            <span>${icon("eye")} ${formatViews(v.views)} · ${sh.index + 1}/${sh.ids.length}</span>
            <div class="sm-actions">${shareButtons(url, title, true)}<a class="btn btn-red btn-round" href="${url}" target="_blank" rel="noopener" title="YouTube par dekhein">${icon("youtube")}</a></div>
          </div>
        </div>
      </div>
      <div class="sm-nav">
        <button type="button" data-sm="prev" aria-label="Pichla short"${sh.index === 0 ? " disabled" : ""}>${icon("chevron-up")}</button>
        <button type="button" data-sm="next" aria-label="Agla short"${sh.index === sh.ids.length - 1 ? " disabled" : ""}>${icon("chevron-down")}</button>
      </div>
    </div>
    <p class="sm-hint">Upar / neeche swipe karein — agla / pichla short</p>`;
}

export function setupShortsModal() {
  const m = document.getElementById("shorts-modal");
  if (!m) return;
  m.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sm]");
    if (!b) return;
    const a = b.dataset.sm;
    if (a === "close") closeShorts();
    else if (a === "prev") stepShort(-1);
    else if (a === "next") stepShort(1);
    else if (a === "backdrop" && e.target === b) closeShorts();
  });
  document.addEventListener("keydown", (e) => {
    if (!sh.open) return;
    if (e.key === "Escape") closeShorts();
    if (e.key === "ArrowDown" || e.key === "ArrowRight") stepShort(1);
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") stepShort(-1);
  });
  let y0 = null;
  m.addEventListener("touchstart", (e) => (y0 = e.touches[0].clientY), { passive: true });
  m.addEventListener("touchend", (e) => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dy) > 60) stepShort(dy < 0 ? 1 : -1);
    y0 = null;
  });
}

/* =============================================================================
   YOUTUBE CHANNEL HEADER — bilkul YouTube mobile app ke channel page jaisa
   ============================================================================= */
export function channelHeader(active = "/") {
  const c = state.channel;
  const tabs = [["/", "Home"], ["/videos", "Videos"], ["/shorts", "Shorts"], ["/live", "Live"], ["/series", "Playlists"], ["/paid", "Paid Videos"], ["/posts", "Posts"]];
  return `<section class="card ytc">
    <a class="ytc-banner" href="${links.channel}" target="_blank" rel="noopener">${img([state.images.banner], "HNS TV channel banner")}</a>
    <div class="ytc-body">
      ${img([state.images.logo], "HNS TV", "ytc-avatar")}
      <div class="ytc-info">
        <h2 class="ytc-name">${esc(c.title || "HNS TV")}</h2>
        <p class="ytc-meta"><b>${esc(c.handle || "@HNStvIslamic")}</b><span>•</span>${esc(c.subscribers || "")} subscribers<span>•</span>${c.videos_count || state.videos.length} videos</p>
        <p class="ytc-desc" dir="rtl">${SITE.tagline} — ${SITE.motto}</p>
        <div class="ytc-actions">
          ${subscribeBtn("Subscribe")}
          <a class="btn btn-soft" href="${links.channel}" target="_blank" rel="noopener">${icon("youtube", "red")} YouTube par kholein</a>
        </div>
      </div>
    </div>
    <nav class="ytc-tabs no-scrollbar" aria-label="Channel tabs">${tabs.map(([p, l]) => `<a href="${href(p)}"${p === active ? ' class="active"' : ""}>${l}</a>`).join("")}</nav>
  </section>`;
}

/* =============================================================================
   COMMUNITY POSTS — YouTube ke "Posts" tab jaise
   ============================================================================= */
const videoLink = (v) => href(v.kind === "short" ? `/shorts?v=${v.id}` : `/watch/${v.id}`);

/** Post ke text mein links: channel ki video ho to website ke andar khulti hai, warna naye tab mein */
function linkify(text) {
  return esc(text).replace(/https?:\/\/[^\s<]+/g, (url) => {
    const id = (url.match(/(?:youtu\.be\/|[?&;]v=|\/shorts\/)([\w-]{11})/) || [])[1];
    const v = id && state.map.get(id);
    if (v) return `<a class="post-link" href="${videoLink(v)}">▶ Video dekhein</a>`;
    return `<a class="post-link" href="${url}" target="_blank" rel="noopener">${url.length > 48 ? `${url.slice(0, 45)}…` : url}</a>`;
  });
}

export function postCard(p) {
  const text = p.text || "";
  const long = text.length > 360;
  const vids = (p.video_ids || []).map((id) => state.map.get(id)).filter(Boolean);
  const imgs = (p.images || []).slice(0, 4);
  return `<article class="card post">
    <header class="post-head">
      ${img([state.images.logo], "HNS TV", "post-avatar")}
      <div><b>${esc(state.channel.title || "HNS TV")}</b><span>${esc(p.published || timeAgo(p.date))}</span></div>
    </header>
    ${text ? `<div class="post-text${long ? " clamp-8" : ""}${hasUrdu(text) ? " is-urdu" : ""}" dir="auto">${linkify(text)}</div>${long ? `<button type="button" class="more-btn" data-action="post-more">Mazeed parhein</button>` : ""}` : ""}
    ${imgs.length ? `<div class="post-images n${imgs.length}">${imgs.map((u) => `<a href="${esc(u.replace(/=s\d+/, "=s1600"))}" target="_blank" rel="noopener">${img([u], "Post ki tasveer")}</a>`).join("")}</div>` : ""}
    ${vids.length ? `<div class="post-videos">${vids.map((v) => videoRow(v, videoLink(v))).join("")}</div>` : ""}
    <footer class="post-foot">
      <span>${icon("thumbs-up")} ${p.votes || 0}</span>
      <a href="https://www.youtube.com/post/${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${icon("message-circle")} YouTube par dekhein</a>
    </footer>
  </article>`;
}

/* =============================================================================
   MOBILE APP — install banner aur promo
   ============================================================================= */
export function installBannerHTML() {
  return `${img([state.images.logo], "", "ib-logo")}
    <div class="ib-text"><b>HNS TV App</b><span>Mobile par app ki tarah chalayein — free</span></div>
    <button type="button" class="btn btn-red btn-sm" data-action="install-app">${icon("download")} Install</button>
    <button type="button" class="ib-close" data-action="dismiss-install" aria-label="Band karein">${icon("x")}</button>`;
}

export function appPromo() {
  return `<div class="container" data-web-only><a class="app-promo" href="${href("/app")}">
    <span class="app-promo-icon">${icon("smartphone")}</span>
    <span class="app-promo-text"><b>HNS TV App — ab aap ke mobile mein 📱</b><span>Ek tap mein install: home screen par icon, full screen, bilkul free${state.apk ? " • Android APK bhi mojood" : ""}</span></span>
    <span class="btn btn-gradient">${icon("download")} Install</span>
  </a></div>`;
}
