/* =============================================================================
   pages.js — website ke saare pages.
   Har page { title, html, mount } wapas karta hai:
     title → browser tab ka naam, html → page ka content,
     mount(root) → page dikhne ke baad buttons/player waghera chalu karta hai.
   ============================================================================= */
import { icon } from "./icons.js";
import { paidFolderSection, apkAboutCard } from "./paid-ui.js";
import {
  SITE, state, links, esc, href, navigate, titleOf, formatViews, timeAgo, formatTotal, thumb, hasUrdu,
  sortByDate, sortByViews, debounce, watched, saved, autoplay, findSeries, findTopic, seriesOfVideo,
  seriesStats, seriesBlurb, sortSeries, countTopics, searchAll, siteUrl, matchText, ytUrl, shareUrl, pwa, device,
} from "./core.js";
import {
  img, subscribeBtn, saveButton, autoplaySwitch, shareButtons, sectionHeader, viewAll, pills, bindPills, pageHero,
  emptyState, videoCard, shortsGrid, seriesCard, videoRow, subscribeCTA, askBox, mountAsk, mountPlayer, openShorts,
  channelHeader, postCard, appPromo,
} from "./components.js";

const PAGE_SIZE = 24;
const SERIES_SORTS = [
  { value: "recommended", label: "Recommended", icon: "star" },
  { value: "popular", label: "Popular", icon: "flame" },
  { value: "recent", label: "Recently Added", icon: "clock" },
];
const longVideos = () => state.videos.filter((v) => v.kind !== "short");
const shortVideos = () => state.videos.filter((v) => v.kind === "short");

/* =============================================================================
   HOME
   ============================================================================= */
function heroCarousel() {
  const c = state.channel;
  const latest = sortByDate(state.videos.filter((v) => v.kind === "video"))[0];
  const stats = [[`${state.videos.length}+`, "Videos"], [`${state.series.length}`, "Series"], [`${c.subscribers || "—"}+`, "Subscribers"], [`${c.views || "—"}+`, "Views"]];
  const latestSlide = latest
    ? `<div class="hero-slide slide-3" data-slide="2">
        ${img([thumb(latest.id, "max"), thumb(latest.id, "hq")], "", "slide3-bg")}
        <div class="slide3-shade"></div>
        <div class="container">
          <div class="anim-up">
            <span class="latest-tag">${icon("radio")} Latest Upload</span>
            <h2 dir="auto" class="latest-title">${esc(titleOf(latest))}</h2>
            <p class="latest-meta">${formatViews(latest.views)} • ${timeAgo(latest.date)}${latest.duration ? ` • ${esc(latest.duration)}` : ""}</p>
            <div class="hero-actions">
              <a class="btn btn-gradient btn-lg" href="${href(`/watch/${latest.id}`)}">${icon("play", "fill")} Abhi Dekhein</a>
              <button type="button" class="btn btn-ghost btn-lg" data-action="scroll-series">Series Explore Karein</button>
            </div>
          </div>
          <a class="latest-thumb anim-up" href="${href(`/watch/${latest.id}`)}">
            ${img([thumb(latest.id, "max"), thumb(latest.id, "hq")], titleOf(latest))}
            <span class="big-play"><span>${icon("play", "fill")}</span></span>
          </a>
        </div>
      </div>`
    : "";
  return `<section class="hero" data-hero>
    <div class="hero-slides">
      <div class="hero-slide slide-1 active" data-slide="0">
        <img class="hero-bg" src="${esc(state.images.hero)}" alt="">
        <div class="hero-shade"></div>
        <div class="container">
          <div class="hero-text anim-up">
            <p class="hero-bismillah" dir="rtl">بِسْمِ اللّٰہِ الرَّحْمٰنِ الرَّحِیْم</p>
            <h1 class="hero-title">Ilm-e-Deen Seekho,<br> Wo bhi Bilkul <span class="text-gradient">FREE</span></h1>
            <p class="hero-motto" dir="rtl">${SITE.motto}</p>
            <div class="hero-actions">
              <a class="btn btn-gradient btn-lg" href="${href("/videos")}">${icon("play", "fill")} Videos Dekhein</a>
              ${subscribeBtn("Subscribe Karein", "btn-white btn-lg")}
            </div>
            <dl class="hero-stats">${stats.map(([n, l]) => `<div><dt>${esc(n)}</dt><dd>${l}</dd></div>`).join("")}</dl>
          </div>
        </div>
      </div>
      <div class="hero-slide slide-2" data-slide="1">
        <div class="glow-orb"></div>
        <div class="container">
          <div class="anim-up">
            <p class="slide-kicker">Kyun HNS TV?</p>
            <h2 class="slide-title">Asli Ilm, <span class="text-gradient">Asaan Andaaz</span> Mein</h2>
            <ul class="features">${SITE.features.map((f) => `<li>${icon("circle-check")}${esc(f)}</li>`).join("")}</ul>
          </div>
          <div class="slide-logo"><div class="logo-glow">${img([state.images.logo], "HNS TV")}</div></div>
        </div>
      </div>
      ${latestSlide}
    </div>
    <button type="button" class="hero-arrow prev" data-hero-prev aria-label="Pichli slide">${icon("chevron-left")}</button>
    <button type="button" class="hero-arrow next" data-hero-next aria-label="Agli slide">${icon("chevron-right")}</button>
    <div class="hero-dots">${[0, 1, latest ? 2 : null].filter((x) => x !== null).map((k) => `<button type="button" class="${k === 0 ? "active" : ""}" data-hero-dot="${k}" aria-label="Slide ${k + 1}"></button>`).join("")}</div>
  </section>`;
}

function mountHero(root) {
  const hero = root.querySelector("[data-hero]");
  if (!hero) return undefined;
  const slides = [...hero.querySelectorAll("[data-slide]")];
  const dots = [...hero.querySelectorAll("[data-hero-dot]")];
  let i = 0;
  let paused = false;
  const show = (n) => {
    i = (n + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("active", k === i));
    dots.forEach((d, k) => d.classList.toggle("active", k === i));
  };
  hero.querySelector("[data-hero-prev]").addEventListener("click", () => show(i - 1));
  hero.querySelector("[data-hero-next]").addEventListener("click", () => show(i + 1));
  dots.forEach((d, k) => d.addEventListener("click", () => show(k)));
  hero.addEventListener("mouseenter", () => (paused = true));
  hero.addEventListener("mouseleave", () => (paused = false));
  const timer = setInterval(() => {
    if (!paused && !document.hidden) show(i + 1);
  }, 8000);
  return () => clearInterval(timer);
}

export function homePage() {
  const latest = sortByDate(state.videos.filter((v) => v.kind === "video")).slice(0, 8);
  const popular = sortByViews(longVideos()).slice(0, 8);
  const shorts = shortVideos();
  const lives = sortByDate(state.videos.filter((v) => v.kind === "live"));
  const counts = countTopics();
  const html = `
    ${state.source && state.source.files && state.source.files.length ? `<a class="code-strip" data-source-only href="${href("/code")}">${icon("code")}<span>Is website ka <b>poora code</b> — har file ek tap mein Copy karein</span><b class="code-strip-cta">Source Code →</b></a>` : ""}
    ${heroCarousel()}

    <div class="container mt-8">${channelHeader("/")}</div>

    <section class="section" id="series"><div class="container">
      ${sectionHeader({ title: "Explore from", highlight: `${state.series.length}+ Series`, subtitle: "Mukammal silsilay — shuru se aakhir tak tarteeb se, bilkul free", action: pills("series-sort", SERIES_SORTS, "recommended") })}
      <div class="grid grid-series" data-series-grid>${sortSeries("recommended").slice(0, 8).map(seriesCard).join("")}</div>
      <div class="center mt-8">${viewAll("/series", `Sab ${state.series.length} Series Dekhein`)}</div>
    </div></section>

    ${paidFolderSection()}

    <section class="section"><div class="container">
      ${sectionHeader({ title: `${icon("sparkles", "orange")} Latest`, highlight: "Videos", subtitle: "HNS TV ki sab se nayi uploads", action: viewAll("/videos", `All ${longVideos().length} Videos`) })}
      <div class="grid grid-videos">${latest.map(videoCard).join("")}</div>
    </div></section>

    <section class="section"><div class="container">
      ${sectionHeader({ title: `${icon("clapperboard", "red")} HNS`, highlight: "Shorts", subtitle: "Chhoti magar qeemti baatein — ek minute mein", action: viewAll("/shorts", `All ${shorts.length} Shorts`) })}
      ${shortsGrid(shorts.slice(0, 14), shorts.map((v) => v.id), "shorts-row no-scrollbar")}
    </div></section>

    <section class="section"><div class="container">
      ${sectionHeader({ title: "Mauzuaat", highlight: "(Topics)", subtitle: "Apni pasand ka mauzu chunein" })}
      <div class="grid grid-topics">${state.topics
        .filter((t) => counts[t.slug])
        .map((t) => `<a class="topic-card" href="${href(`/videos?topic=${t.slug}`)}"><span class="topic-emoji">${t.emoji}</span><span class="topic-urdu">${esc(t.urdu)}</span><span class="topic-name">${esc(t.name)}</span><span class="topic-count">${counts[t.slug]} videos</span></a>`)
        .join("")}</div>
    </div></section>

    <section class="section"><div class="container">
      ${sectionHeader({ title: `${icon("flame", "red")} Most`, highlight: "Popular", subtitle: "Sab se zyada dekhi jaane wali videos", action: viewAll("/videos?sort=popular") })}
      <div class="grid grid-videos">${popular.map(videoCard).join("")}</div>
    </div></section>

    ${lives.length ? `<section class="section"><div class="container">
      ${sectionHeader({ title: `${icon("radio", "red")} Live`, highlight: "Streams", subtitle: "Live Islamic Q&A aur lectures ki recordings", action: viewAll("/live", "Live Page") })}
      <div class="grid grid-live">${lives.map(videoCard).join("")}</div>
    </div></section>` : ""}

    ${state.posts.length ? `<section class="section"><div class="container">
      ${sectionHeader({ title: `${icon("newspaper", "red")} Channel`, highlight: "Posts", subtitle: "YouTube community posts — taaza khabrein aur nikaat", action: viewAll("/posts", `All ${state.posts.length} Posts`) })}
      <div class="grid grid-posts">${state.posts.slice(0, 3).map(postCard).join("")}</div>
    </div></section>` : ""}

    ${appPromo()}

    ${subscribeCTA()}`;

  return {
    title: "HNS TV ┃ Islamic Knowledge & Spirituality — Free Bayanat, Series & Shorts",
    html,
    mount(root) {
      bindPills(root, "series-sort", (v) => {
        root.querySelector("[data-series-grid]").innerHTML = sortSeries(v).slice(0, 8).map(seriesCard).join("");
      });
      return mountHero(root);
    },
  };
}

/* =============================================================================
   VIDEOS (search, filters, topics, load more)
   ============================================================================= */
export function videosPage(query) {
  const st = {
    kind: ["all", "video", "live", "short"].includes(query.get("type")) ? query.get("type") : "all",
    sort: ["recent", "popular", "oldest"].includes(query.get("sort")) ? query.get("sort") : "recent",
    topic: query.get("topic") || "",
    text: "",
    limit: PAGE_SIZE,
  };
  const topic = findTopic(st.topic);
  const counts = {
    all: longVideos().length,
    video: state.videos.filter((v) => v.kind === "video").length,
    live: state.videos.filter((v) => v.kind === "live").length,
    short: shortVideos().length,
  };
  const filtered = () => {
    let list = state.videos.filter((v) => (st.kind === "all" ? v.kind !== "short" : v.kind === st.kind));
    if (st.topic) list = list.filter((v) => (v.topics || []).includes(st.topic));
    if (st.text.trim()) {
      const m = matchText(st.text);
      list = list.filter((v) => m(`${v.title} ${v.clean}`));
    }
    if (st.sort === "popular") return sortByViews(list);
    if (st.sort === "oldest") return sortByDate(list).reverse();
    return st.kind === "short" ? list : sortByDate(list);
  };
  const chip = (slug, label) =>
    `<a class="chip${st.topic === slug ? " active" : ""}" href="${href(slug ? `/videos?topic=${slug}` : "/videos")}">${label}</a>`;

  const html = `
    ${pageHero(
      "HNS TV Library",
      topic ? `${topic.emoji} ${esc(topic.name)} <span class="naskh orange">${esc(topic.urdu)}</span>` : `All <span class="text-gradient">Videos</span>`,
      `<span data-count>0</span> videos mil gayi — bayanat, lectures, live Q&A aur series. Sab bilkul free.`,
      `<div class="hero-search">${icon("search")}<input data-filter placeholder="In videos mein dhoondein…" aria-label="Filter videos"><button type="button" data-clear hidden aria-label="Clear">${icon("x")}</button></div>`,
    )}
    <div class="container mt-8">
      <div class="paid-tabs"><a class="active" href="${href("/videos")}">${icon("film")} Free Videos</a><a href="${href("/paid")}">${icon("lock")} Paid Videos <span>2</span></a></div>
      <div class="toolbar mt-6">
        ${pills("kind", [
          { value: "all", label: "All", icon: "film", count: counts.all },
          { value: "video", label: "Videos", count: counts.video },
          { value: "live", label: "Live", icon: "radio", count: counts.live },
          { value: "short", label: "Shorts", count: counts.short },
        ], st.kind)}
        ${pills("sort", [
          { value: "recent", label: "Recently Added", icon: "clock" },
          { value: "popular", label: "Popular", icon: "flame" },
          { value: "oldest", label: "Oldest", icon: "history" },
        ], st.sort)}
      </div>
      <div class="chips">${chip("", "Sab Mauzuaat")}${state.topics.map((t) => chip(t.slug, `${t.emoji} ${esc(t.name)}`)).join("")}</div>
      <div class="mt-8" data-results></div>
    </div>`;

  return {
    title: topic ? `${topic.name} Videos ┃ HNS TV` : "All Videos ┃ HNS TV",
    html,
    mount(root) {
      const results = root.querySelector("[data-results]");
      const input = root.querySelector("[data-filter]");
      const clear = root.querySelector("[data-clear]");
      const draw = () => {
        const list = filtered();
        root.querySelector("[data-count]").textContent = list.length;
        if (!list.length) {
          results.innerHTML = emptyState("🔍", "Koi video nahi mili", "Filter badal kar ya doosra lafz likh kar dobara try karein.");
          return;
        }
        const shown = list.slice(0, st.limit);
        results.innerHTML =
          (st.kind === "short" ? shortsGrid(shown, list.map((v) => v.id)) : `<div class="grid grid-videos">${shown.map(videoCard).join("")}</div>`) +
          (st.limit < list.length ? `<div class="center mt-10"><button type="button" class="btn btn-navy btn-lg" data-more>Load More (${list.length - st.limit} baaqi)</button></div>` : "");
      };
      bindPills(root, "kind", (v) => { st.kind = v; st.limit = PAGE_SIZE; draw(); });
      bindPills(root, "sort", (v) => { st.sort = v; st.limit = PAGE_SIZE; draw(); });
      input.addEventListener("input", debounce(() => { st.text = input.value; st.limit = PAGE_SIZE; clear.hidden = !input.value; draw(); }, 150));
      clear.addEventListener("click", () => { input.value = ""; st.text = ""; clear.hidden = true; draw(); input.focus(); });
      results.addEventListener("click", (e) => {
        if (e.target.closest("[data-more]")) { st.limit += PAGE_SIZE; draw(); }
      });
      draw();
    },
  };
}

/* =============================================================================
   SHORTS
   ============================================================================= */
export function shortsPage(query) {
  const all = shortVideos();
  const html = `
    ${pageHero(
      "HNS TV Shorts",
      `Chhoti Videos, <span class="text-gradient">Bari Baatein</span>`,
      `${all.length} shorts — Naat, Ramadan reminders, Kashf, Hizbul Bahr aur bohat kuch. Swipe karein aur dekhte jayein.`,
      `<div class="hero-actions"><button type="button" class="btn btn-gradient btn-lg" data-play-all>${icon("play", "fill")} Shorts Play Karein</button><a class="btn btn-ghost btn-lg" href="${links.shorts}" target="_blank" rel="noopener">YouTube par Shorts</a></div>`,
    )}
    <div class="container mt-8">
      ${pills("shorts-sort", [{ value: "latest", label: "Latest", icon: "clock" }, { value: "popular", label: "Popular", icon: "flame" }], "latest")}
      <div class="mt-6" data-shorts-list>${shortsGrid(all)}</div>
    </div>`;
  return {
    title: "Shorts ┃ HNS TV",
    html,
    mount(root) {
      let list = all;
      bindPills(root, "shorts-sort", (v) => {
        list = v === "popular" ? sortByViews(all) : all;
        root.querySelector("[data-shorts-list]").innerHTML = shortsGrid(list);
      });
      root.querySelector("[data-play-all]").addEventListener("click", () => openShorts(list.map((v) => v.id), 0));
      const start = query.get("v");
      if (start) {
        const ids = all.map((v) => v.id);
        const k = ids.indexOf(start);
        openShorts(k >= 0 ? ids : [start], Math.max(k, 0));
      }
    },
  };
}

/* =============================================================================
   SERIES LIST
   ============================================================================= */
export function seriesListPage() {
  const total = state.series.filter((s) => s.slug !== "all-videos").reduce((a, s) => a + s.video_ids.length, 0);
  const html = `
    ${pageHero("Mukammal Silsilay", `Explore from <span class="text-gradient">${state.series.length}+ Series</span>`, `${total}+ episodes — har series ko shuru se aakhir tak tarteeb se dekhein. Aap ki progress khud save hoti hai.`)}
    <div class="container mt-8">
      ${pills("series-sort", SERIES_SORTS, "recommended")}
      <div class="grid grid-series mt-6" data-series-grid>${state.series.map(seriesCard).join("")}</div>
    </div>`;
  return {
    title: "Explore Series ┃ HNS TV",
    html,
    mount(root) {
      bindPills(root, "series-sort", (v) => {
        root.querySelector("[data-series-grid]").innerHTML = sortSeries(v).map(seriesCard).join("");
      });
    },
  };
}

/* =============================================================================
   SERIES DETAIL (muft.pk course page jaisa: player + episodes list)
   ============================================================================= */
export function seriesPage(slug, query) {
  const s = findSeries(slug);
  if (!s) return notFoundPage();
  const { vids, totalSec, views } = seriesStats(s);
  if (!vids.length) return notFoundPage();
  const cur = vids.find((v) => v.id === query.get("v")) || vids[0];
  const idx = vids.indexOf(cur);
  const prev = vids[idx - 1];
  const next = vids[idx + 1];
  const epLink = (id) => href(`/series/${s.slug}?v=${id}`);
  const done = vids.filter((v) => watched.has(v.id)).length;
  const pct = Math.round((done / vids.length) * 100);
  const title = titleOf(cur);
  const desc = s.description || seriesBlurb(s);

  const html = `
    <div class="breadcrumb"><div class="container"><a href="${href("/")}">Home</a><span>/</span><a href="${href("/series")}">Series</a><span>/</span><b>${esc(s.name)}</b></div></div>
    <div class="container layout-series mt-6">
      <div class="main-col">
        <div class="player" data-player></div>
        <div class="panel">
          <div class="tags"><span class="tag tag-red">Episode ${idx + 1} / ${vids.length}</span><span class="tag">${s.emoji} ${esc(s.name)}</span></div>
          <h1 dir="auto" class="watch-title${hasUrdu(title) ? " is-urdu" : ""}">${esc(title)}</h1>
          <p class="meta-line"><span>${icon("eye")} ${formatViews(cur.views)}</span>${cur.date ? `<span>${timeAgo(cur.date)}</span>` : ""}${cur.duration ? `<span>${icon("clock")} ${esc(cur.duration)}</span>` : ""}</p>
          <div class="ep-nav">
            <div class="ep-buttons">
              <a class="btn btn-outline" ${prev ? `href="${epLink(prev.id)}"` : 'aria-disabled="true"'}>${icon("chevron-left")} Pichla</a>
              <a class="btn btn-navy" ${next ? `href="${epLink(next.id)}"` : 'aria-disabled="true"'}>Agla Episode ${icon("chevron-right")}</a>
            </div>
            ${autoplaySwitch("Auto-play next")}
          </div>
        </div>
        <div class="panel">
          <h2 class="panel-title">About This Series</h2>
          <div class="stats-3">
            <div><b>${vids.length}</b><span>Episodes</span></div>
            <div><b>${formatTotal(totalSec) || "—"}</b><span>Total Time</span></div>
            <div><b>${formatViews(views).replace(" views", "")}</b><span>Views</span></div>
          </div>
          <p dir="auto" class="desc clamp-5" data-desc>${esc(desc)}</p>
          ${desc.length > 260 ? `<button type="button" class="more-btn" data-more-desc>Mazeed parhein</button>` : ""}
          <div class="panel-foot">
            <a class="btn btn-red" href="https://www.youtube.com/playlist?list=${encodeURIComponent(s.id)}" target="_blank" rel="noopener">${icon("youtube")} Playlist on YouTube ${icon("external-link")}</a>
            ${shareButtons(shareUrl(`/series/${s.slug}`, `https://www.youtube.com/playlist?list=${encodeURIComponent(s.id)}`), `${s.name} — HNS TV`)}
          </div>
        </div>
        ${askBox(cur)}
      </div>
      <aside class="side-col">
        <div class="card episodes">
          <button type="button" class="episodes-head" data-toggle-episodes>${icon("list-video", "orange")}<span>Series Content</span>${icon("chevron-down", "chev")}</button>
          <div class="episodes-progress">
            <div class="progress-row"><span>${done}/${vids.length} dekh li</span><b>${pct}%</b></div>
            <div class="progress"><div class="progress-bar" style="width:${pct}%"></div></div>
          </div>
          <div class="episodes-list thin-scrollbar" data-episodes>${vids.map((v, k) => videoRow(v, epLink(v.id), { index: k + 1, active: v.id === cur.id, seen: watched.has(v.id) })).join("")}</div>
        </div>
      </aside>
    </div>`;

  return {
    title: `${s.name} ┃ HNS TV Series`,
    html,
    mount(root) {
      const stop = mountPlayer(root.querySelector("[data-player]"), cur.id, {
        title,
        kind: cur.kind,
        embed: cur.embed !== false,
        onPlay: () => watched.add(cur.id),
        onEnded: () => {
          watched.add(cur.id);
          if (autoplay.get() && next) navigate(`/series/${s.slug}?v=${next.id}`);
        },
      });
      const more = root.querySelector("[data-more-desc]");
      if (more) {
        more.addEventListener("click", () => {
          const open = !root.querySelector("[data-desc]").classList.toggle("clamp-5");
          more.textContent = open ? "Kam dikhayein" : "Mazeed parhein";
        });
      }
      const list = root.querySelector("[data-episodes]");
      root.querySelector("[data-toggle-episodes]").addEventListener("click", (e) => {
        list.hidden = !list.hidden;
        e.currentTarget.classList.toggle("closed", list.hidden);
      });
      const active = list.querySelector(".row.active");
      if (active) list.scrollTop = Math.max(active.offsetTop - list.offsetTop - 8, 0);
      mountAsk(root);
      return stop;
    },
  };
}

/* =============================================================================
   WATCH (ek video)
   ============================================================================= */
export function watchPage(id) {
  const v = state.map.get(id) || { id, title: "HNS TV Video", clean: "HNS TV Video", kind: "video", views: 0, topics: [] };
  const title = titleOf(v);
  const inSeries = seriesOfVideo(id);
  const myTopics = v.topics || [];
  watched.add(id);

  // "Up Next": pehle series ka agla episode, phir usi mauzu ki videos, phir nayi videos
  const s0 = inSeries[0];
  const nextInSeries = s0 ? s0.video_ids[s0.video_ids.indexOf(id) + 1] : undefined;
  const seriesIds = new Set(inSeries.flatMap((s) => s.video_ids));
  const byDate = sortByDate(longVideos());
  const rank = new Map(byDate.map((x, i) => [x.id, i]));
  const related = byDate
    .filter((x) => x.id !== id)
    .map((x) => ({
      x,
      score: (x.id === nextInSeries ? 100 : 0) + (seriesIds.has(x.id) ? 10 : 0) + (x.topics || []).filter((t) => myTopics.includes(t)).length * 4,
    }))
    .sort((a, b) => b.score - a.score || rank.get(a.x.id) - rank.get(b.x.id))
    .slice(0, 18)
    .map((r) => r.x);
  const next = related[0];

  const html = `
    <div class="container layout-watch mt-6">
      <div class="main-col">
        <div class="player" data-player></div>
        <div class="panel">
          <div class="tags">
            ${v.kind === "live" ? `<span class="tag tag-live">🔴 Live Replay</span>` : ""}
            ${v.kind === "short" ? `<span class="tag tag-red">Short</span>` : ""}
            ${myTopics.map((t) => findTopic(t)).filter(Boolean).map((t) => `<a class="tag" href="${href(`/videos?topic=${t.slug}`)}">${t.emoji} ${esc(t.name)}</a>`).join("")}
          </div>
          <h1 dir="auto" class="watch-title${hasUrdu(title) ? " is-urdu" : ""}">${esc(title)}</h1>
          <p class="meta-line"><span>${icon("eye")} ${formatViews(v.views)}</span>${v.date ? `<span>${icon("calendar")} ${timeAgo(v.date)}</span>` : ""}${v.duration ? `<span>${icon("clock")} ${esc(v.duration)}</span>` : ""}</p>
          <div class="split">
            <div class="channel-row">
              ${img([state.images.logo], "HNS TV", "channel-avatar")}
              <div><b>HNS TV</b><small>${esc(state.channel.subscribers || "")} subscribers</small></div>
              ${subscribeBtn("Subscribe")}
            </div>
            <div class="actions">
              ${saveButton(id)}
              <a class="btn btn-soft" href="${ytUrl(v)}" target="_blank" rel="noopener">YouTube par ${icon("external-link")}</a>
            </div>
          </div>
          <div class="split" style="display:block">
            <p class="share-label">Share karein — sadqa-e-jariya 🤲</p>
            ${shareButtons(shareUrl(`/watch/${id}`, ytUrl(v)), title)}
          </div>
          ${inSeries.length ? `<div class="series-box">
            <p>${icon("layers")} Yeh video in series ka hissa hai:</p>
            <div class="series-box-links">${inSeries.map((s) => `<a href="${href(`/series/${s.slug}?v=${id}`)}">${s.emoji} ${esc(s.name)} (${s.video_ids.indexOf(id) + 1}/${s.video_ids.length})</a>`).join("")}</div>
          </div>` : ""}
        </div>
        ${askBox(v)}
      </div>
      <aside class="side-col">
        <div class="card upnext">
          <div class="upnext-head"><h2>Up Next</h2>${autoplaySwitch("Autoplay")}</div>
          <div class="upnext-list">${related.map((x) => videoRow(x, href(`/watch/${x.id}`), { seen: watched.has(x.id) })).join("")}</div>
        </div>
      </aside>
    </div>`;

  return {
    title: `${title} — HNS TV`,
    html,
    mount(root) {
      const stop = mountPlayer(root.querySelector("[data-player]"), id, {
        title,
        kind: v.kind,
        embed: v.embed !== false,
        onEnded: () => {
          if (autoplay.get() && next) navigate(`/watch/${next.id}`);
        },
      });
      mountAsk(root);
      return stop;
    },
  };
}

/* =============================================================================
   LIVE
   ============================================================================= */
export function livePage() {
  const lives = sortByDate(state.videos.filter((v) => v.kind === "live"));
  const html = `
    ${pageHero("HNS TV Live", `<span class="ping-dot"></span> Live Islamic <span class="text-gradient">Q&amp;A</span>`, "آپ کے سوالوں کے جوابات لائیو — Live bayanat aur sawal-jawab. Notification ON karein taake koi live miss na ho.")}
    <div class="container mt-8 live-grid">
      <div class="live-player" data-live>
        ${img([state.images.banner], "")}
        <div class="live-placeholder">
          <button type="button" class="live-play" data-action="load-live" aria-label="Live player load karein">${icon("play", "fill")}</button>
          <b>Live Player Load Karein</b>
          <p>Agar HNS TV abhi live hai to stream yahin chalegi. Live na ho to neeche pichli live streams dekhein.</p>
        </div>
      </div>
      <div class="card live-card">
        <h2>${icon("radio")} Live Kab Hota Hai?</h2>
        <p>HNS TV par waqtan fawaqtan Live Islamic Q&amp;A, Tasawwuf lectures aur roohani nashist hoti hai. Subscribe kar ke 🔔 bell icon dabayein — live shuru hote hi notification mil jayegi.</p>
        <div class="btns">
          <a class="btn btn-navy btn-lg" href="${links.live}" target="_blank" rel="noopener">${icon("youtube", "red")} YouTube Live par Jayein</a>
          ${subscribeBtn("Subscribe & Bell 🔔", "btn-lg")}
        </div>
      </div>
    </div>
    <section class="section"><div class="container">
      ${sectionHeader({ title: "Pichli", highlight: "Live Streams", subtitle: `${lives.length} live recordings` })}
      ${lives.length ? `<div class="grid grid-live">${lives.map(videoCard).join("")}</div>` : emptyState("📡", "Abhi koi live recording nahi")}
    </div></section>`;
  return { title: "Live Islamic Q&A ┃ HNS TV", html };
}

/* =============================================================================
   ABOUT
   ============================================================================= */
export function aboutPage() {
  const c = state.channel;
  const stats = [
    ["users", `${c.subscribers || "—"}+`, "Subscribers"],
    ["video", `${state.videos.length}+`, "Videos"],
    ["eye", `${c.views || "—"}+`, "Total Views"],
    ["calendar", c.joined || "—", "Joined"],
    ["map-pin", c.country || "Pakistan", "Country"],
  ];
  const initials = (n) => n.split(" ").filter((w) => /^[A-Z]/.test(w)).slice(0, 2).map((w) => w[0]).join("");
  const html = `
    <div class="container mt-6">
      <div class="about-card">
        ${img([state.images.banner], "HNS TV", "about-banner")}
        <div class="about-head">
          <div class="about-id">
            ${img([state.images.logo], "HNS TV", "about-avatar")}
            <div><h1 class="about-name">HNS TV</h1><p class="about-sub">${esc(c.handle || "@HNStvIslamic")} • ${esc(c.subscribers || "")} subscribers • ${state.videos.length} videos</p></div>
          </div>
          <div class="actions">${subscribeBtn()}<a class="btn btn-soft" href="${links.channel}" target="_blank" rel="noopener">${icon("globe")} Channel</a></div>
        </div>
      </div>
    </div>
    <div class="container mt-8 about-grid">
      <div class="main-col">
        <div class="urdu-block" dir="rtl">
          <p class="urdu big">بسم اللہ الرحمن الرحیم</p>
          <p class="urdu mid">🔹 ${SITE.tagline} 🔹</p>
          <p class="urdu body">${SITE.about}</p>
        </div>
        <div class="panel">
          <h2 class="panel-title">Hamara Maqsad — Yahan Aap Paayenge</h2>
          <div class="mission-grid">${SITE.mission.map((m) => `<div class="mission"><span class="emoji">${m.icon}</span><div><p class="urdu" dir="rtl">${m.urdu}</p><p>${m.roman}</p></div></div>`).join("")}</div>
        </div>
        <div class="panel">
          <h2 class="panel-title">${icon("mic", "red")} Ulama &amp; Speakers</h2>
          <p class="section-sub">Silsila Naqshbandiya Shazliya ke ulama-e-kiraam ke bayanat</p>
          <div class="scholars">${SITE.scholars.map((s) => `<a class="scholar" href="${href(`/search?q=${encodeURIComponent(s.search)}`)}"><span class="scholar-avatar">${initials(s.name)}</span><span><b>${esc(s.name)}</b><small>${esc(s.role)}</small></span></a>`).join("")}</div>
        </div>
      </div>
      <aside class="side-stack">
        <div class="panel">
          <h2 class="panel-title">Channel Stats</h2>
          <ul class="stats-list">${stats.map(([ic, val, label]) => `<li><span class="ico-box">${icon(ic)}</span><span><b>${esc(val)}</b><small>${label}</small></span></li>`).join("")}</ul>
        </div>
        <div class="panel">
          <h2 class="panel-title">Raabta &amp; Share</h2>
          <p class="section-sub">Sawalat ke liye har video ke neeche "Apna Sawal Poochein" use karein. Channel share kar ke ilm phelayein.</p>
          <div class="mt-6"><a class="btn btn-navy btn-lg" style="width:100%" href="${links.community}" target="_blank" rel="noopener">${icon("bell")} Community Posts</a></div>
          <div class="mt-6">${shareButtons(shareUrl("/"), "HNS TV — Islamic Knowledge & Spirituality")}</div>
        </div>
      </aside>
    </div>
    ${subscribeCTA()}
    ${apkAboutCard()}
    <div class="container"><p class="about-developer-credit" data-developer-credit>${icon("code")}<span>Developer by <strong>Ahmed Ali Khan</strong></span></p></div>`;
  return { title: "About HNS TV ┃ اسلام اور علم کی روشنی میں آپ کا چینل", html };
}

/* =============================================================================
   SEARCH
   ============================================================================= */
export function searchPage(q) {
  const res = searchAll(q);
  const long = res.videos.filter((v) => v.kind !== "short");
  const shorts = res.videos.filter((v) => v.kind === "short");
  const total = res.series.length + res.videos.length;
  const html = `
    ${pageHero("Search Results", `“<span class="text-gradient">${esc(q)}</span>”`, `${total} results mile`)}
    <div class="container">
      ${total === 0 ? `<div class="mt-8">${emptyState("🔍", "Koi result nahi mila", "Spelling check karein ya mukhtasar lafz likhein — jaise “Hizb”, “Kashf”, “Ramadan”, “Istikhara”.", `<a class="btn btn-navy" href="${href("/videos")}">All Videos Dekhein</a>`)}</div>` : ""}
      ${res.series.length ? `<section class="section">${sectionHeader({ title: "Series", highlight: `(${res.series.length})` })}<div class="grid grid-series">${res.series.map(seriesCard).join("")}</div></section>` : ""}
      ${long.length ? `<section class="section">${sectionHeader({ title: "Videos", highlight: `(${long.length})` })}<div class="grid grid-videos">${long.map(videoCard).join("")}</div></section>` : ""}
      ${shorts.length ? `<section class="section">${sectionHeader({ title: "Shorts", highlight: `(${shorts.length})` })}${shortsGrid(shorts)}</section>` : ""}
    </div>`;
  return { title: q ? `“${q}” — Search ┃ HNS TV` : "Search ┃ HNS TV", html };
}

/* =============================================================================
   MERI LIST (saved + history)
   ============================================================================= */
export function myListPage() {
  const savedList = saved.list().map((id) => state.map.get(id)).filter(Boolean);
  const historyList = watched.list().map((id) => state.map.get(id)).filter(Boolean).slice(0, 24);
  const mixed = (list) => {
    const longs = list.filter((v) => v.kind !== "short");
    const shorts = list.filter((v) => v.kind === "short");
    return `${longs.length ? `<div class="grid grid-videos">${longs.map(videoCard).join("")}</div>` : ""}${shorts.length ? `<div class="mt-6">${shortsGrid(shorts)}</div>` : ""}`;
  };
  const clearBtn = (action) => `<button type="button" class="btn btn-outline" data-action="${action}">${icon("trash-2")} Clear</button>`;
  const html = `
    ${pageHero("Meri List", `Saved &amp; <span class="text-gradient">History</span>`, "Aap ki saved videos aur haal hi mein dekhi gayi videos — sirf aap ke device par mehfooz.")}
    <div class="container">
      <section class="section">
        ${sectionHeader({ title: `${icon("bookmark", "red")} Saved`, highlight: `(${savedList.length})`, action: savedList.length ? clearBtn("clear-saved") : "" })}
        ${savedList.length ? mixed(savedList) : emptyState("🔖", "Abhi koi video save nahi ki", "Kisi bhi video par “Save” dabayein — woh yahan aa jayegi.", `<a class="btn btn-navy" href="${href("/videos")}">Videos Dekhein</a>`)}
      </section>
      <section class="section">
        ${sectionHeader({ title: `${icon("history", "orange")} Recently`, highlight: "Watched", action: historyList.length ? clearBtn("clear-history") : "" })}
        ${historyList.length ? mixed(historyList) : emptyState("📺", "History khaali hai", "Jo videos aap dekhenge woh yahan nazar aayengi.")}
      </section>
    </div>`;
  return { title: "Meri List ┃ HNS TV", html };
}

/* =============================================================================
   404
   ============================================================================= */
/* =============================================================================
   MOBILE APP — HNS TV ko mobile mein install karein
   ============================================================================= */
export function appPage() {
  const installed = pwa.installed();
  const phoneVideos = sortByDate(state.videos.filter((v) => v.kind === "video")).slice(0, 3);
  const features = [
    ["zap", "Tez", "Home screen se ek tap mein khulti hai"],
    ["smartphone", "Full Screen", "Browser ke baghair — bilkul app jaisi"],
    ["sparkles", "Nayi Videos", "Channel ki nayi videos khud aa jati hain"],
    ["wifi-off", "Kam Internet", "App ka dhancha mobile mein save rehta hai"],
    ["bookmark", "Meri List", "Saved videos aur history mehfooz"],
    ["monitor-smartphone", "Har Device", "Android, iPhone aur Computer"],
  ];
  const html = `
    ${pageHero("HNS TV Mobile App", `HNS TV ab aap ke <span class="text-gradient">Mobile</span> mein 📱`, "Ek tap mein install karein — home screen par HNS TV ka icon, full screen app, bilkul free. Play Store ki zaroorat nahi.")}
    <div class="container mt-8 app-grid">
      <div class="phone-wrap" aria-hidden="true">
        <div class="phone">
          <div class="phone-notch"></div>
          <div class="phone-screen">
            <div class="phone-header">${img([state.images.logo], "", "phone-logo")}<b>HNS TV</b></div>
            <div class="phone-cards">${phoneVideos.map((v) => `<div class="phone-card">${img([thumb(v.id, "mq")], "")}<p class="clamp-2" dir="auto">${esc(titleOf(v))}</p></div>`).join("")}</div>
            <div class="phone-tabs">${["house", "film", "clapperboard", "layers", "radio"].map((i) => icon(i)).join("")}</div>
          </div>
        </div>
      </div>
      <div class="app-options">
        ${installed ? `<div class="card app-card done"><h2>✅ App install ho chuki hai</h2><p>Aap HNS TV app istemal kar rahe hain — JazakAllah! Nayi videos khud aati rahengi.</p></div>` : `
        <div class="card app-card" data-install-card>
          <h2>${icon("smartphone", "red")} 1-Tap Install</h2>
          <p>Android (Chrome) aur Computer par neeche wala button dabayein — HNS TV app ban kar home screen par aa jayegi.</p>
          <button type="button" class="btn btn-red btn-lg" data-action="install-app">${icon("download")} Install HNS TV App</button>
          <p class="muted small" data-install-hint></p>
        </div>`}
        ${state.apk && state.shell === "web" ? `<div class="card app-card">
          <h2>${icon("download", "red")} Android App (APK)</h2>
          <p>Seedha Android app download karein — WhatsApp par doston ko bhi bhej sakte hain.</p>
          <button type="button" class="btn btn-navy btn-lg" data-action="download-apk">${icon("download")} HNS-TV.apk Download</button>
          <ol class="steps"><li>Download hone ke baad <b>HNS-TV.apk</b> file kholein</li><li>Mobile poochay to <b>"Is source se allow karein"</b> (Unknown apps) ON karein</li><li><b>Install</b> → <b>Open</b> ✅</li></ol>
        </div>` : ""}
        <div class="card app-card${device.android ? " highlight" : ""}" data-steps="android">
          <h2>🤖 Android (Chrome)</h2>
          <ol class="steps"><li>Chrome mein upar kone par ${icon("ellipsis-vertical")} menu dabayein</li><li><b>"Install app"</b> ya <b>"Add to Home screen"</b> chunein</li><li><b>Install</b> dabayein — HNS TV ka icon home screen par aa jayega</li></ol>
        </div>
        <div class="card app-card${device.ios ? " highlight" : ""}" data-steps="ios">
          <h2>🍎 iPhone / iPad (Safari)</h2>
          <ol class="steps"><li>Website <b>Safari</b> mein kholein aur neeche ${icon("share")} <b>Share</b> dabayein</li><li>Neeche scroll kar ke ${icon("square-plus")} <b>"Add to Home Screen"</b> chunein</li><li>Upar <b>Add</b> dabayein ✅</li></ol>
        </div>
        <div class="card app-card qr-card">
          <img class="qr" src="https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(siteUrl("/app"))}" alt="QR code" loading="lazy" referrerpolicy="no-referrer">
          <div><h2>${icon("qr-code", "red")} Computer par hain?</h2><p>Mobile ke camera se yeh QR code scan karein — website mobile par khul jayegi, phir wahan se install kar lein.</p></div>
        </div>
      </div>
    </div>
    <section class="section"><div class="container">
      ${sectionHeader({ title: "App ke", highlight: "Fayde", subtitle: "Ek dafa install karein, ilm ki roshni hamesha saath rakhein" })}
      <div class="grid grid-topics">${features.map(([i, t, d]) => `<div class="topic-card feature">${icon(i, "red")}<b>${t}</b><span>${d}</span></div>`).join("")}</div>
    </div></section>`;
  return {
    title: "HNS TV Mobile App ┃ Install karein",
    html,
    mount(root) {
      const hint = root.querySelector("[data-install-hint]");
      const update = () => {
        if (!hint) return;
        hint.textContent = pwa.canPrompt()
          ? "✅ Aap ka browser tayyar hai — button dabate hi install ho jayegi."
          : device.ios
            ? "iPhone par neeche diya gaya 'iPhone / iPad (Safari)' wala tareeqa istemal karein."
            : "Button kaam na kare to neeche diye gaye tareeqe se install karein (Chrome menu ⋮ → Install app).";
      };
      update();
      return pwa.onChange(update);
    },
  };
}

/* =============================================================================
   POSTS — channel ke Community Posts (YouTube app ke "Posts" tab jaise)
   ============================================================================= */
export function postsPage() {
  const posts = state.posts;
  const html = `
    ${pageHero("HNS TV Community", `Channel ki <span class="text-gradient">Posts</span>`, `${posts.length} posts — taaza khabrein, bayanat ke nikaat aur tasveerein, bilkul YouTube app ke "Posts" tab ki tarah.`)}
    <div class="container mt-8">
      <div class="posts-wrap">
        ${posts.length ? posts.map(postCard).join("") : emptyState("📰", "Abhi koi post nahi", "Jab channel par nayi post aayegi, woh yahan nazar aayegi.")}
        <div class="center"><a class="btn btn-outline" href="${links.community}" target="_blank" rel="noopener">${icon("youtube", "red")} YouTube par sab posts dekhein</a></div>
      </div>
    </div>`;
  return { title: "Community Posts ┃ HNS TV", html };
}

export function notFoundPage() {
  return {
    title: "Page nahi mila ┃ HNS TV",
    html: `<div class="container" style="padding:80px 16px">${emptyState("🧭", "Yeh page nahi mila", "Link ghalat ho sakta hai. Home par wapas jayein ya videos explore karein.", `<a class="btn btn-navy" href="${href("/")}">Home</a><a class="btn btn-outline" href="${href("/videos")}">All Videos</a>`)}</div>`,
  };
}
