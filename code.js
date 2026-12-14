/* =============================================================================
   code.js — 💻 "Source Code" page  (#/code)
   Website ki har file: Code dekhein · Copy · Download · poora project ZIP.

   Files preview website ke build mein saath aati hain (src/App.tsx bhejta hai).
   JavaScript server par yeh page code NAHI dikhata — wahan server/index.mjs mein aap ka
   admin password ho sakta hai, is liye code public karna theek nahi.
   ============================================================================= */
import { icon } from "./icons.js";
import { state, esc, href, toast, copyText } from "./core.js";
import { pageHero, emptyState } from "./components.js";
import { makeZip, bytesFromUrl } from "./zip.js";

const ROOT = "hnstv-web/";

/* Files kis tarteeb se dikhein */
const ORDER = [
  "server/index.mjs",
  "server/auth.mjs",
  "server/catalog.mjs",
  "package.json",
  "hnstv-web/templates/index.html",
  "hnstv-web/admin.html",
  "hnstv-web/static/css/style.css",
  "hnstv-web/static/css/auth.css",
  "hnstv-web/static/css/paid.css",
  "hnstv-web/static/js/auth.js",
  "hnstv-web/static/js/auth-ui.js",
  "hnstv-web/static/js/paid-ui.js",
  "hnstv-web/static/js/app.js",
  "hnstv-web/static/js/core.js",
  "hnstv-web/static/js/pages.js",
  "hnstv-web/static/js/components.js",
  "hnstv-web/static/js/code.js",
  "hnstv-web/static/js/zip.js",
  "hnstv-web/static/js/icons.js",
  "hnstv-web/static/js/sw.js",
  "scripts/build-apk.mjs",
  "server/database.mjs",
  "server/catalog.mjs",
  "scripts/export-web.mjs",
  "hnstv-web/.gitignore",
  "README.md",

  "hnstv-web/static/images/logo.svg",
  "hnstv-web/android-app/AndroidManifest.xml",
  "hnstv-web/android-app/src/com/hnstv/app/MainActivity.java",
  "hnstv-web/android-app/res/values/styles.xml",
  "scripts/build-apk.mjs",
  "hnstv-web/data/channel.json",
  "hnstv-web/data/paid-courses.json",
  "index.html",
  "package.json",
  "vite.config.ts",
  "tsconfig.json",
  "src/main.tsx",
  "src/App.tsx",
  "src/hnstv.d.ts",
  "src/vite-env.d.ts",
  "public/manifest.webmanifest",
];

/* Har file ka chhota sa taaruf */
const NOTES = {
  "server/index.mjs": "HNS TV server — saare pages, API, sawal/jawab, admin panel, mobile app (manifest, APK)",
  "server/catalog.mjs": "YouTube se videos, shorts, live, playlists aur posts nikalta hai",
  "package.json": "Zaroori server library",
  "hnstv-web/templates/index.html": "Website ka dhancha — header, menu, footer, mobile tabs",
  "hnstv-web/admin.html": "Admin panel — sawalat ke jawab",
  "hnstv-web/static/css/style.css": "Poora design — rang, layout, mobile",
  "hnstv-web/static/js/app.js": "JavaScript ki shuruaat — router, search, buttons, install",
  "hnstv-web/static/js/core.js": "Data, search, Meri List, history, mobile app",
  "hnstv-web/static/js/pages.js": "Saare pages — Home, Videos, Shorts, Series, Watch, Live, Posts, App…",
  "hnstv-web/static/js/components.js": "Cards, YouTube player, shorts player, posts, sawal box",
  "hnstv-web/static/js/code.js": "Yahi 'Source Code' page",
  "hnstv-web/static/js/zip.js": "ZIP file banane ka code",
  "hnstv-web/static/js/icons.js": "Saare icons (SVG)",
  "hnstv-web/static/js/sw.js": "Service Worker — mobile app install aur offline",
  "scripts/build-apk.mjs": "Android APK build — npm run apk",

  "hnstv-web/Procfile": "Internet hosting (Render / Railway) ke liye",
  "hnstv-web/.gitignore": "GitHub par kaunsi files upload na hon",
  "README.md": "Poori guide — chalana, admin, hosting, mobile app",
  "hnstv-web/static/images/logo.svg": "Backup logo (asal logo YouTube channel se aata hai)",
  "hnstv-web/android-app/AndroidManifest.xml": "Android app ka naam, icon aur ijazat",
  "hnstv-web/android-app/src/com/hnstv/app/MainActivity.java": "Android app ka Java code (WebView, full screen video, back button)",
  "hnstv-web/android-app/res/values/styles.xml": "Android app ke rang",
  "scripts/build-apk.mjs": "Nayi APK banane ka JavaScript script",
  "hnstv-web/data/channel.json": "Channel data — existing videos, playlists and posts",
};

/* Groups — har file pehle wale matching group mein jati hai */
const GROUPS = [
  { title: "Server files", sub: "Website ke server files — API, accounts aur live TV", test: (p) => p.startsWith("server/") || p === "package.json" },
  { title: "📄 HTML (Templates)", sub: "Website ka dhancha", test: (p) => p.startsWith(`${ROOT}templates/`) },
  { title: "🎨 CSS (Design)", sub: "Rang, layout aur mobile design", test: (p) => p.startsWith(`${ROOT}static/css/`) },
  { title: "⚡ JavaScript", sub: "Website ka dimagh — pages, player, search, app install", test: (p) => p.startsWith(`${ROOT}static/js/`) },
  { title: "▶️ Chalane wali files & Guide", sub: "Windows / Mac par chalane, hosting aur poori guide", test: (p) => /^hnstv-web\/[^/]+$/.test(p) },
  { title: "🖼️ Logo (SVG)", sub: "Yeh tasveer bhi text file hai — copy ho sakti hai", test: (p) => p.startsWith(`${ROOT}static/images/`) },
  { title: "🤖 Android App (Java)", sub: "Mobile app (APK) ka code", test: (p) => p.startsWith(`${ROOT}android-app/`) },
  { title: "📊 Data", sub: "Zaroori nahi — server khud bana leta hai", test: (p) => p.startsWith(`${ROOT}data/`) },
  { title: "🧩 Preview (React + Vite)", sub: "Yeh files sirf is preview website ke liye hain — HNS TV project ko inki zaroorat nahi", test: () => true },
];

const LANG_LABEL = { mjs: "JS", html: "HTML", css: "CSS", js: "JS", java: "JAVA", xml: "XML", sh: "SH", txt: "TXT", md: "MD", json: "JSON", ts: "TS", svg: "SVG" };
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", apk: "application/vnd.android.package-archive" };

const baseName = (p) => p.split("/").pop();
const dirName = (p) => p.slice(0, p.length - baseName(p).length);
const extOf = (p) => {
  const m = baseName(p).match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : "";
};
const kb = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
const fmt = (n) => n.toLocaleString("en-US");

function langOf(path) {
  const ext = { webmanifest: "json", tsx: "ts" }[extOf(path)] || extOf(path);
  return LANG_LABEL[ext] ? ext : "txt";
}

function prepare(list) {
  const enc = new TextEncoder();
  const rank = (p) => {
    const i = ORDER.indexOf(p);
    return i < 0 ? ORDER.length : i;
  };
  return list
    .map((f) => {
      const newlines = (f.content.match(/\n/g) || []).length;
      return {
        ...f,
        name: baseName(f.path),
        lang: langOf(f.path),
        lines: f.content.endsWith("\n") || !f.content ? newlines : newlines + 1,
        bytes: enc.encode(f.content).length,
        note: NOTES[f.path] || "",
      };
    })
    .sort((a, b) => rank(a.path) - rank(b.path) || a.path.localeCompare(b.path));
}

function binNote(p) {
  if (p.endsWith(".apk")) return "Android app — mobile mein install karein";
  if (p.includes("/mipmap-")) return "Android app ka icon";
  if (p.includes("/icons/")) return "Mobile app (install) ka icon";
  if (p.endsWith("hero.jpg")) return "Home page ki badi tasveer";
  return "";
}

const dataSize = (url) => {
  const comma = url.indexOf(",");
  return url.startsWith("data:") && comma > 0 ? Math.floor(((url.length - comma - 1) * 3) / 4) : 0;
};

/* Folder ka naqsha (tree) — file ke naam par tap → us file par pahunchein */
function treeHTML(entries) {
  const root = { dirs: new Map(), files: [] };
  for (const e of entries) {
    const parts = (e.path.startsWith(ROOT) ? e.path.slice(ROOT.length) : e.path).split("/");
    let node = root;
    for (const dir of parts.slice(0, -1)) {
      if (!node.dirs.has(dir)) node.dirs.set(dir, { dirs: new Map(), files: [] });
      node = node.dirs.get(dir);
    }
    node.files.push({ name: parts[parts.length - 1], target: e.target });
  }
  const rows = [`<div class="tree-row tree-dir">HNS TV project/</div>`];
  const walk = (node, prefix) => {
    const items = [
      ...[...node.dirs.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, child]) => ({ name, child })),
      ...[...node.files].sort((a, b) => a.name.localeCompare(b.name)),
    ];
    items.forEach((it, i) => {
      const last = i === items.length - 1;
      const branch = `<span class="tree-pre">${prefix}${last ? "└── " : "├── "}</span>`;
      if (it.child) {
        rows.push(`<div class="tree-row">${branch}<span class="tree-dir">${esc(it.name)}/</span></div>`);
        walk(it.child, `${prefix}${last ? "    " : "│   "}`);
      } else {
        rows.push(`<div class="tree-row">${branch}<button type="button" data-code="jump" data-target="${it.target}">${esc(it.name)}</button></div>`);
      }
    });
  };
  walk(root, "");
  return rows.join("");
}

function fileCard(f, i) {
  return `<article class="card code-file" id="cf-${i}">
    <header class="cf-head">
      <span class="cf-lang lang-${f.lang}">${LANG_LABEL[f.lang]}</span>
      <div class="cf-info">
        <p class="cf-path">${esc(dirName(f.path))}<b>${esc(f.name)}</b></p>
        <p class="cf-meta">${fmt(f.lines)} lines • ${kb(f.bytes)}</p>
        ${f.note ? `<p class="cf-note">${esc(f.note)}</p>` : ""}
      </div>
    </header>
    <div class="cf-actions">
      <button type="button" class="btn btn-red" data-code="copy" data-i="${i}">${icon("copy")} <span>Copy</span></button>
      <button type="button" class="btn btn-soft" data-code="view" data-i="${i}">${icon("eye")} <span>Code dekhein</span></button>
      <button type="button" class="btn btn-soft" data-code="download" data-i="${i}">${icon("download")} <span>Download</span></button>
    </div>
    <pre class="code-view" hidden></pre>
  </article>`;
}

function binRow(b, j) {
  const name = baseName(b.path);
  const isImage = /\.(png|jpe?g)$/i.test(name);
  const size = dataSize(b.url);
  return `<div class="card bin-row" id="cb-${j}">
    ${isImage ? `<img class="bin-thumb" src="${esc(b.url)}" alt="" loading="lazy">` : `<span class="bin-thumb">${icon("smartphone")}</span>`}
    <div class="cf-info">
      <p class="cf-path">${esc(dirName(b.path))}<b>${esc(name)}</b></p>
      <p class="cf-meta">${size ? `${kb(size)} • ` : ""}${esc(binNote(b.path))}</p>
    </div>
    <button type="button" class="btn btn-soft" data-code="bin" data-j="${j}">${icon("download")} <span>Download</span></button>
  </div>`;
}

function saveFile(name, data, type = "application/octet-stream") {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function unavailable() {
  return {
    title: "Source Code ┃ HNS TV",
    html: `<div class="container" style="padding:80px 16px">${emptyState(
      "💻",
      "Source code yahan nahi dikhaya jata",
      "Yeh page sirf preview website par har file ka code dikhata hai. HNS TV project ki saari files aap ke 'hnstv-web' folder mein pehle se mojood hain.",
      `<a class="btn btn-navy" href="${href("/")}">Home</a>`,
    )}</div>`,
  };
}

export function codePage() {
  const src = state.source;
  if (!src || !src.files || !src.files.length) return unavailable();

  const files = prepare(src.files);
  const bins = (src.binaries || []).filter((b) => b && b.url).sort((a, b) => a.path.localeCompare(b.path));
  const totalLines = files.reduce((n, f) => n + f.lines, 0);
  const totalBytes = files.reduce((n, f) => n + f.bytes, 0);
  const groups = GROUPS.map((g) => ({ ...g, items: [] }));
  files.forEach((f, i) => groups.find((g) => g.test(f.path)).items.push(i));
  const copyAllFiles = files.filter((f) => !f.path.endsWith("/channel.json"));

  const tree = treeHTML([
    ...files.map((f, i) => ({ path: f.path, target: `cf-${i}` })),
    ...bins.map((b, j) => ({ path: b.path, target: `cb-${j}` })).filter((e) => e.path.startsWith(ROOT)),
  ]);

  const allText = () => {
    const line = "=".repeat(72);
    const head = `HNS TV — poori website ka source code (${copyAllFiles.length} files)\nHar file ko usi naam aur usi folder mein save karein.\n\n`;
    return head + copyAllFiles.map((f) => `${line}\n📄 FILE: ${f.path}\n${line}\n${f.content.replace(/\s+$/, "")}\n`).join("\n");
  };

  const buildZip = async () => {
    const entries = files
      .filter((f) => !f.path.endsWith("/channel.json") || f.path.startsWith(ROOT))
      .map((f) => ({
        name: f.path,
        data: f.path.endsWith(".bat") ? f.content.replace(/\r?\n/g, "\r\n") : f.content,
        exec: f.path.endsWith(".sh"),
      }));
    for (const b of bins) {
      if (b.path.startsWith(ROOT)) entries.push({ name: b.path, data: await bytesFromUrl(b.url) });
    }
    return makeZip(entries);
  };

  const html = `<div data-code-page>
    ${pageHero(
      "HNS TV Source Code",
      `Website ka <span class="text-gradient">Poora Code</span> 💻`,
      `${files.length} files • ${fmt(totalLines)} lines • ${kb(totalBytes)} — har file ke saath <b>Copy</b> button. Copy karein aur apne computer par usi naam ki file mein Paste karein.`,
      `<div class="code-actions">
        <button type="button" class="btn btn-gradient btn-lg" data-code="zip">${icon("download")} <span>Poora Project ZIP</span></button>
        <button type="button" class="btn btn-ghost btn-lg" data-code="copy-all">${icon("copy")} <span>Sab code ek saath Copy</span></button>
        <button type="button" class="btn btn-ghost btn-lg" data-code="download-all">${icon("download")} <span>ALL-CODE.txt</span></button>
      </div>`,
    )}
    <div class="container mt-8 code-layout">
      <aside class="code-side">
        <div class="card code-box">
          <h2>📝 Copy-Paste kaise karein</h2>
          <ol class="steps">
            <li>Computer par ek folder banayein: <b>hnstv-web</b></li>
            <li>Neeche har file ka laal <b>Copy</b> button dabayein</li>
            <li>Notepad / VS Code mein nayi file banayein — <b>bilkul wahi naam aur wahi folder</b> (jaise <code>static/css/style.css</code>) — Paste karke Save karein</li>
            <li>Tasveerein aur icons neeche se <b>Download</b> karein — ya seedha upar se <b>ZIP</b> le lein (sab kuch tayyar)</li>
            <li>Sab files ho jayein to terminal mein <b>npm install</b> aur <b>npm start</b> chalayein ✅</li>
          </ol>
          <p class="code-tip">💡 Notepad mein Save karte waqt <b>"Save as type: All Files"</b> aur <b>Encoding: UTF-8</b> chunein — warna file ka naam <code>app.js.txt</code> ban jayega aur Urdu likhai kharab ho jayegi.</p>
        </div>
        <details class="card code-box code-tree" open>
          <summary><h2>📁 Folder ka naqsha <span class="muted small">(naam par tap → file)</span></h2></summary>
          <div class="tree">${tree}</div>
        </details>
      </aside>
      <div class="code-main">
        ${groups
          .filter((g) => g.items.length)
          .map(
            (g) => `<section class="code-group">
              <div class="code-group-head"><h2>${g.title}</h2><p>${esc(g.sub)}</p></div>
              ${g.items.map((i) => fileCard(files[i], i)).join("")}
            </section>`,
          )
          .join("")}
        ${bins.length ? `<section class="code-group">
          <div class="code-group-head"><h2>📦 Tasveerein, Icons aur APK</h2><p>Yeh text nahi — inhein Download karein aur isi folder mein rakhein</p></div>
          ${bins.map(binRow).join("")}
          <p class="code-tip">🔒 Android app ki sign key (<code>android-app/hnstv.keystore</code>) security ki wajah se yahan nahi di gayi — <code>npm run apk</code> pehli dafa chalne par nayi key khud bana leta hai. <code>android-app/assets/web/index.html</code> build command se banti hai (README dekhein).</p>
        </section>` : ""}
      </div>
    </div>
  </div>`;

  return {
    title: "Source Code (Copy-Paste) ┃ HNS TV",
    html,
    mount(root) {
      const page = root.querySelector("[data-code-page]");
      const flash = (btn, label) => {
        const span = btn.querySelector("span");
        const old = span ? span.textContent : "";
        btn.classList.add("copied");
        if (span) span.textContent = label;
        setTimeout(() => {
          btn.classList.remove("copied");
          if (span) span.textContent = old;
        }, 2000);
      };
      page.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-code]");
        if (!b) return;
        const act = b.dataset.code;
        const f = b.dataset.i !== undefined ? files[Number(b.dataset.i)] : null;
        try {
          if (act === "copy") {
            await copyText(f.content, `✅ ${f.name} copy ho gayi — ab Paste karein`);
            flash(b, "Copied ✓");
          } else if (act === "view") {
            const pre = b.closest(".code-file").querySelector(".code-view");
            if (!pre.dataset.ready) {
              pre.textContent = f.content;
              pre.dataset.ready = "1";
            }
            pre.hidden = !pre.hidden;
            b.querySelector("span").textContent = pre.hidden ? "Code dekhein" : "Band karein";
          } else if (act === "download") {
            saveFile(f.name, f.content, "text/plain;charset=utf-8");
          } else if (act === "jump") {
            const el = page.querySelector(`#${b.dataset.target}`);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "start" });
              el.classList.add("flash");
              setTimeout(() => el.classList.remove("flash"), 1600);
            }
          } else if (act === "copy-all") {
            await copyText(allText(), `✅ Sab ${copyAllFiles.length} files ka code copy ho gaya`);
            flash(b, "Copied ✓");
          } else if (act === "download-all") {
            saveFile("HNS-TV-ALL-CODE.txt", allText(), "text/plain;charset=utf-8");
          } else if (act === "zip") {
            const span = b.querySelector("span");
            b.disabled = true;
            span.textContent = "ZIP ban rahi hai…";
            try {
              saveFile("HNS-TV-web-project.zip", await buildZip());
              toast("📦 ZIP download ho rahi hai — extract karke npm install aur npm start chalayein");
            } finally {
              b.disabled = false;
              span.textContent = "Poora Project ZIP";
            }
          } else if (act === "bin") {
            const x = bins[Number(b.dataset.j)];
            saveFile(baseName(x.path), await bytesFromUrl(x.url), MIME[extOf(x.path)]);
          }
        } catch (err) {
          console.error(err);
          toast("⚠️ Yeh kaam nahi ho saka — dobara koshish karein");
        }
      });
    },
  };
}
