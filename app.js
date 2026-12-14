/* =============================================================================
   app.js — website yahan se shuru hoti hai
   • URL dekh kar sahi page dikhata hai (router)
   • Header ka search, mobile menu, buttons (save, copy, share, autoplay)
   • JavaScript server se aaya data:  window.HNSTV = { mode, data, images }
   ============================================================================= */
import { hydrateIcons, icon } from "./icons.js";
import {
  state, initData, configureRouter, usingHash, currentRoute, navigate, replaceRoute, href, esc, thumb, titleOf, debounce,
  searchAll, saved, autoplay, watched, onStoreChange, toast, copyText, refreshLatest, pwa, device, setupPWA,
} from "./core.js";
import { saveButton, openShorts, closeShorts, setupShortsModal, installBannerHTML } from "./components.js";
import * as pages from "./pages.js";
import { codePage } from "./code.js";
import { auth, AUTH_PATHS, protectedRoute, routeTarget, safeNext } from "./auth.js";
import { authPage, renderAccount } from "./auth-ui.js";
import { paidPage, paidCoursePage } from "./paid-ui.js";

let booted = false;
let loggingOut = false;
let cleanup = null;

/* ---------------- Router: URL → page ---------------- */
function pageFor(route) {
  const [section = "", param] = route.segments;
  const q = route.query;
  switch (section) {
    case "": return pages.homePage();
    case "home": return pages.homePage();
    case "videos": return pages.videosPage(q);
    case "shorts": return pages.shortsPage(q);
    case "series":
    case "playlists": return param ? pages.seriesPage(param, q) : pages.seriesListPage();
    case "watch": return param ? pages.watchPage(param) : pages.notFoundPage();
    case "live": return pages.livePage();
    case "about": return pages.aboutPage();
    case "search": return pages.searchPage(q.get("q") || "");
    case "my-list": return pages.myListPage();
    case "app": return pages.appPage();
    case "posts": return pages.postsPage();
    case "code": return codePage();
    case "paid": return param ? paidCoursePage(param) : paidPage();
    case "login": return authPage("login", q);
    case "signup":
    case "register": return authPage("signup", q);
    case "forgot-password": return authPage("forgot-password", q);
    case "reset-password": return authPage("reset-password", q);
    default: return pages.notFoundPage();
  }
}

function render({ keepScroll = false } = {}) {
  if (cleanup) {
    try { cleanup(); } catch { /* ignore */ }
    cleanup = null;
  }
  closeShorts();
  closeMenus();
  let route = currentRoute();
  if (route.segments[0] === "studio" || route.segments[0] === "live-editor") {
    replaceRoute("/live");
    route = currentRoute();
  }
  if (protectedRoute(route) && !auth.user && auth.ready) {
    replaceRoute(`/login?next=${encodeURIComponent(routeTarget(route))}`);
    route = currentRoute();
  }
  if (auth.user && ["login", "signup", "register"].includes(route.segments[0])) {
    replaceRoute(safeNext(route.query.get("next")));
    route = currentRoute();
  }
  let page;
  try {
    if (protectedRoute(route) && !auth.ready) {
      page = { title: "HNS TV", html: '<div class="loading"><div class="spinner"></div><p>Restoring your session…</p></div>' };
    } else {
      page = pageFor(route);
    }
  } catch (err) {
    console.error(err);
    page = pages.notFoundPage();
  }
  const app = document.getElementById("app");
  app.innerHTML = page.html;
  app.classList.remove("page-enter");
  void app.offsetWidth;
  if (route.segments[0] !== "paid") app.classList.add("page-enter");
  document.title = page.title;
  updateNav(route.path);
  updateInstallBanner();
  if (!keepScroll) window.scrollTo(0, 0);
  if (page.mount) {
    const c = page.mount(app);
    if (typeof c === "function") cleanup = c;
  }
}

function updateNav(path) {
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const p = a.dataset.nav;
    const on = p === "/" ? path === "/" : path === p || path.startsWith(`${p}/`);
    a.classList.toggle("active", on);
  });
}

/* ---------------- Header: menu, mobile search, saved badge ---------------- */
function closeMenus() {
  const drawer = document.getElementById("drawer");
  if (drawer && !drawer.hidden) {
    drawer.hidden = true;
    document.body.classList.remove("no-scroll");
  }
  const ms = document.getElementById("mobile-search");
  const toggle = document.getElementById("search-toggle");
  if (ms && !ms.hidden) {
    ms.hidden = true;
    if (toggle) toggle.innerHTML = icon("search");
  }
  document.querySelectorAll(".search-dropdown").forEach((d) => (d.hidden = true));
}

function updateSavedBadge() {
  const el = document.getElementById("saved-count");
  if (!el) return;
  const n = saved.list().length;
  el.textContent = n;
  el.hidden = n === 0;
}

function setupHeader() {
  const header = document.getElementById("site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const drawer = document.getElementById("drawer");
  const menuBtn = document.getElementById("menu-open");
  if (menuBtn && drawer) {
    menuBtn.addEventListener("click", () => {
      drawer.hidden = false;
      document.body.classList.add("no-scroll");
    });
    drawer.addEventListener("click", (e) => {
      if (e.target.closest("[data-drawer-close]") || e.target.closest("a")) {
        drawer.hidden = true;
        document.body.classList.remove("no-scroll");
      }
    });
  }

  const ms = document.getElementById("mobile-search");
  const toggle = document.getElementById("search-toggle");
  if (ms && toggle) {
    toggle.addEventListener("click", () => {
      ms.hidden = !ms.hidden;
      toggle.innerHTML = icon(ms.hidden ? "search" : "x");
      if (!ms.hidden) ms.querySelector("input").focus();
    });
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ---------------- Live search dropdown (muft.pk jaisa) ---------------- */
function setupSearchBoxes() {
  document.querySelectorAll("[data-search]").forEach((box) => {
    const form = box.querySelector("form");
    const input = box.querySelector("input");
    const dd = box.querySelector(".search-dropdown");
    const close = () => (dd.hidden = true);
    const draw = () => {
      const q = input.value.trim();
      if (!q) return close();
      const res = searchAll(q);
      const total = res.series.length + res.videos.length;
      dd.innerHTML = total === 0
        ? `<p class="sd-empty">Koi result nahi mila — doosra lafz try karein.</p>`
        : res.series.slice(0, 3).map((s) => `<a class="sd-item" href="${href(`/series/${s.slug}`)}"><span class="sd-emoji">${s.emoji}</span><span class="sd-text"><span class="sd-title">${esc(s.name)}</span><span class="sd-sub">Series • ${s.video_ids.length} videos</span></span></a>`).join("") +
          res.videos.slice(0, 6).map((v) => `<a class="sd-item" href="${href(v.kind === "short" ? `/shorts?v=${v.id}` : `/watch/${v.id}`)}"><img class="sd-thumb" src="${thumb(v.id, "mq")}" alt="" loading="lazy" referrerpolicy="no-referrer"><span class="sd-text"><span class="sd-title clamp-2" dir="auto">${esc(titleOf(v))}</span><span class="sd-sub">${v.kind === "live" ? "Live replay" : v.kind}</span></span></a>`).join("") +
          `<a class="sd-all" href="${href(`/search?q=${encodeURIComponent(q)}`)}">Sab ${total} results dekhein →</a>`;
      dd.hidden = false;
    };
    input.addEventListener("input", debounce(draw, 120));
    input.addEventListener("focus", draw);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { close(); input.blur(); }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      close();
      input.blur();
      navigate(`/search?q=${encodeURIComponent(q)}`);
    });
    dd.addEventListener("click", (e) => {
      if (e.target.closest("a")) { close(); input.value = ""; }
    });
    document.addEventListener("click", (e) => {
      if (!box.contains(e.target)) close();
    });
  });
}

/* ---------------- Saare buttons ek jagah se (event delegation) ---------------- */
function setupGlobalEvents() {
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-short-index], [data-action], a");
    if (!el) return;

    if (el.hasAttribute("data-short-index")) {
      const box = el.closest("[data-shorts]");
      if (box) openShorts(box.dataset.shorts.split(",").filter(Boolean), Number(el.dataset.shortIndex));
      return;
    }

    const action = el.dataset.action;
    if (action === "copy") {
      copyText(el.dataset.url);
      el.classList.add("copied");
      const label = el.querySelector("span");
      if (label) label.textContent = "Copied";
      setTimeout(() => {
        el.classList.remove("copied");
        if (label) label.textContent = "Copy Link";
      }, 2000);
    } else if (action === "share") {
      if (navigator.share) navigator.share({ title: el.dataset.title, url: el.dataset.url }).catch(() => {});
      else copyText(el.dataset.url);
    } else if (action === "save") {
      const on = saved.toggle(el.dataset.id);
      el.outerHTML = saveButton(el.dataset.id);
      toast(on ? "Meri List mein save ho gayi 🔖" : "Meri List se hata di gayi");
    } else if (action === "autoplay") {
      autoplay.set(!autoplay.get());
      document.querySelectorAll('[data-action="autoplay"]').forEach((b) => b.setAttribute("aria-pressed", String(autoplay.get())));
    } else if (action === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (action === "clear-saved") {
      saved.clear();
      render({ keepScroll: true });
    } else if (action === "clear-history") {
      watched.clear();
      render({ keepScroll: true });
    } else if (action === "load-live") {
      const box = document.querySelector("[data-live]");
      if (box) box.innerHTML = `<iframe src="https://www.youtube.com/embed/live_stream?channel=${encodeURIComponent(state.channel.id)}&autoplay=1" title="HNS TV Live" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    } else if (action === "scroll-series") {
      const s = document.getElementById("series");
      if (s) s.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (action === "install-app") {
      installApp();
    } else if (action === "dismiss-install") {
      try {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
      updateInstallBanner();
    } else if (action === "download-apk") {
      downloadApk();
    } else if (action === "post-more") {
      const text = el.previousElementSibling;
      if (text) el.textContent = text.classList.toggle("clamp-8") ? "Mazeed parhein" : "Kam dikhayein";
    } else if (action === "account-menu") {
      const menu = document.getElementById("account-menu");
      if (menu) { menu.hidden = !menu.hidden; el.setAttribute("aria-expanded", String(!menu.hidden)); }
    } else if (action === "logout") {
      loggingOut = true;
      auth.logout().then(() => {
        toast("You have been logged out.");
        navigate("/");
        loggingOut = false;
      }).catch((err) => { loggingOut = false; toast(err.message || "Could not log out. Please try again."); });
    } else if (el.tagName === "A") {
      handleLink(e, el);
    }
  });
}

/** JavaScript server par: page reload kiye baghair agla page (SPA) */
function handleLink(e, a) {
  if (usingHash()) return;
  const url = a.getAttribute("href") || "";
  if (!url.startsWith("/") || url.startsWith("//") || a.target === "_blank" || a.hasAttribute("download")) return;
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (/^\/(static|api|admin|download)(\/|$)|^\/(sw\.js|manifest\.webmanifest)/.test(url)) return;
  e.preventDefault();
  navigate(url);
}

/* ---------------- Thumbnail na mile to doosra try karo ---------------- */
function setupImageFallback() {
  const next = (img) => {
    const list = (img.dataset.fallback || "").split("|").filter(Boolean);
    if (!list.length) return;
    img.src = list.shift();
    if (list.length) img.dataset.fallback = list.join("|");
    else delete img.dataset.fallback;
  };
  document.addEventListener("error", (e) => {
    if (e.target && e.target.tagName === "IMG") next(e.target);
  }, true);
  document.addEventListener("load", (e) => {
    const t = e.target;
    if (t && t.tagName === "IMG" && t.dataset.fallback && t.naturalWidth > 0 && t.naturalWidth <= 120) next(t);
  }, true);
}

/* ---------------- Mobile App: install banner, install button, Android APK ---------------- */
const DISMISS_KEY = "hnstv:install-dismissed";
let bannerReady = false;

function bannerDismissed() {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) < 3 * 86400000; // 3 din tak dobara nahi
  } catch {
    return false;
  }
}

function updateInstallBanner() {
  const el = document.getElementById("install-banner");
  if (!el) return;
  const page = currentRoute().segments[0] || "";
  const show =
    bannerReady && state.shell === "web" && !pwa.installed() && page !== "app" && !AUTH_PATHS.has(page) && !bannerDismissed() &&
    (pwa.canPrompt() || device.mobile);
  el.hidden = !show;
  document.body.classList.toggle("has-install-banner", show);
}

function setupInstallBanner() {
  const el = document.getElementById("install-banner");
  if (!el || state.shell !== "web") return;
  el.innerHTML = installBannerHTML();
  setTimeout(() => {
    bannerReady = true;
    updateInstallBanner();
  }, 4000);
  pwa.onChange(updateInstallBanner);
}

async function installApp() {
  if (pwa.canPrompt()) {
    const outcome = await pwa.prompt();
    if (outcome === "accepted") toast("✅ Shukriya! HNS TV App install ho rahi hai…");
    return;
  }
  if ((currentRoute().segments[0] || "") !== "app") {
    navigate("/app");
    return;
  }
  const steps = document.querySelector(device.ios ? "[data-steps='ios']" : "[data-steps='android']");
  if (steps) steps.scrollIntoView({ behavior: "smooth", block: "center" });
  toast(device.ios ? "👇 iPhone: Share → Add to Home Screen" : "👇 Chrome menu (⋮) → Install app / Add to Home screen");
}

async function downloadApk() {
  if (!state.apk) return;
  let url = state.apk;
  try {
    if (url.startsWith("data:")) {
      const blob = await (await fetch(url)).blob();
      url = URL.createObjectURL(new Blob([blob], { type: "application/vnd.android.package-archive" }));
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = "HNS-TV.apk";
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("📥 HNS-TV.apk download ho rahi hai — phir file khol kar Install dabayein");
  } catch {
    toast("⚠️ Download nahi ho saka — website ko Chrome mein khol kar dobara koshish karein");
  }
}

/* ---------------- Footer ki series list ---------------- */
function fillShell() {
  const fs = document.getElementById("footer-series");
  if (fs) {
    fs.innerHTML = state.series
      .filter((s) => s.slug !== "all-videos")
      .slice(0, 6)
      .map((s) => `<li><a href="${href(`/series/${s.slug}`)}">${s.emoji} ${esc(s.name)}</a></li>`)
      .join("");
  }
  const fc = document.getElementById("footer-count");
  if (fc) fc.textContent = state.videos.length;
  updateSavedBadge();
}

/* ---------------- START ---------------- */
export function boot(cfg = window.HNSTV) {
  if (booted || !cfg || !document.getElementById("app")) return;
  booted = true;
  initData(cfg);
  document.body.classList.toggle("shell-android", state.shell === "android");
  document.body.classList.toggle("is-app", pwa.installed());
  document.body.classList.toggle("has-source", !!(state.source && state.source.files && state.source.files.length));
  configureRouter(state.mode === "server" ? "history" : "hash", () => render());
  if (usingHash()) {
    // preview / bina server ke: /videos → #/videos
    document.querySelectorAll('a[href^="/"]').forEach((a) => {
      const h = a.getAttribute("href");
      if (!h.startsWith("//")) a.setAttribute("href", `#${h}`);
    });
  }
  hydrateIcons(document);
  fillShell();
  setupHeader();
  setupSearchBoxes();
  setupShortsModal();
  setupGlobalEvents();
  setupImageFallback();
  setupPWA();
  setupInstallBanner();
  renderAccount();
  auth.onChange(() => {
    renderAccount();
    if (auth.ready && (protectedRoute(currentRoute()) || currentRoute().segments[0] === "paid") && !loggingOut) render({ keepScroll: true });
  });
  auth.init(cfg).then(() => {
    renderAccount();
    if (auth.ready && protectedRoute(currentRoute())) render({ keepScroll: true });
  });
  document.addEventListener("click", (e) => {
    if (e.target.closest(".account-area")) return;
    const menu = document.getElementById("account-menu");
    if (menu) menu.hidden = true;
    document.querySelector('[data-action="account-menu"]')?.setAttribute("aria-expanded", "false");
  });
  onStoreChange((type) => {
    if (type === "saved") updateSavedBadge();
  });
  window.addEventListener(usingHash() ? "hashchange" : "popstate", () => render());
  render();

  // Nayi videos check karo (public homepage previews + authenticated library)
  refreshLatest().then(({ added }) => {
    if (!added.length) return;
    toast(`🎉 ${added.length} nayi video${added.length > 1 ? "s" : ""} HNS TV par aayi hai!`);
    fillShell();
    const section = currentRoute().segments[0] || "";
    if (!["watch", "series", "shorts"].includes(section)) render({ keepScroll: true });
  });
}

// JavaScript server wale page par khud shuru ho jao
if (window.HNSTV && document.getElementById("app")) boot(window.HNSTV);
