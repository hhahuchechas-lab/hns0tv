/* Paid playlists, Easypaisa checkout and manual payment verification. */
import { icon } from "./icons.js";
import { state, esc, href, navigate, toast, copyText, siteUrl } from "./core.js";
import { auth, authLink } from "./auth.js";
import { img, pageHero, sectionHeader, viewAll } from "./components.js";

export const EASYPAISA = "03442572441";
export const EASYPAISA_PLAY = "https://play.google.com/store/apps/details?id=pk.com.telenor.phoenix";
const FALLBACK = "https://easypaisa.com.pk/";
const EASYPAISA_INTENT = `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=pk.com.telenor.phoenix;S.browser_fallback_url=${encodeURIComponent(EASYPAISA_PLAY)};end`;
const KEY = "hnstv:paid-receipts";
let memory = [];

export const paidCourses = () => state.paidCourses || [];
export const findPaid = (slug) => paidCourses().find((c) => c.slug === slug || c.id === slug);
export const money = (n) => `Rs. ${Number(n || 2250).toLocaleString("en-PK")}`;
const localOrders = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
};
function saveLocal(order) {
  const list = localOrders().filter((o) => o.id !== order.id);
  list.unshift(order);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ }
}

export async function paidStatus() {
  if (!auth.user) return { orders: [], entitlements: [] };
  if (state.mode === "server") {
    const r = await fetch("/api/paid/status", { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) return { orders: [], entitlements: [] };
    const j = await r.json();
    memory = j.orders || [];
    return j;
  }
  memory = localOrders().filter((o) => o.user === auth.user.email);
  return { orders: memory, entitlements: [] };
}

export async function submitReceipt(data) {
  if (!auth.user) throw new Error("Please log in first.");
  if (state.mode === "server") {
    const r = await fetch("/api/paid/submit", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": auth.csrf }, body: JSON.stringify(data),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || "Receipt could not be saved.");
    return j;
  }
  if (!/^[A-Z0-9-]{6,64}$/i.test(data.transaction_id)) throw new Error("Enter a valid transaction ID (6–64 letters/numbers).");
  if (!/^(?:03\d{9}|\+923\d{9})$/.test(data.sender_number.replace(/[\s()-]/g, ""))) throw new Error("Enter a valid Pakistani mobile number.");
  const old = localOrders().find((o) => o.user === auth.user.email && o.course_slug === data.course && o.status === "pending");
  if (old) return { order: old, message: "Receipt already saved in this browser." };
  const order = { id: `HNS-${Date.now().toString(36).toUpperCase()}`, user: auth.user.email, course_slug: data.course, amount: 2250, transaction_id: data.transaction_id, sender_number: data.sender_number, status: "pending", preview: true, created_at: new Date().toISOString() };
  saveLocal(order);
  return { order, message: "Receipt saved in preview only. Real payments are verified by the HNS TV admin." };
}

export function openEasypaisa() {
  if (/Android/i.test(navigator.userAgent)) {
    const a = document.createElement("a"); a.href = EASYPAISA_INTENT; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => toast("Easypaisa → Send Money → enter 03442572441"), 400);
  } else {
    window.open(/iPhone|iPad/i.test(navigator.userAgent) ? FALLBACK : EASYPAISA_PLAY, "_blank", "noopener");
    toast("On mobile, open Easypaisa and send to 03442572441");
  }
}

function cover(c) {
  return `<div class="paid-cover ${c.level === "Advanced" ? "advanced" : "basic"}">
    <span class="paid-cover-pattern"></span><span class="paid-cover-kicker">HNS TV · ${esc(c.level)} Course</span>
    <span class="paid-cover-urdu" dir="rtl">حروفِ صوامت</span><span class="paid-cover-title">${c.level === "Advanced" ? "Advanced" : "Basic"} Course</span>
    <span class="paid-cover-bottom">${icon("lock")} Private / Unlisted Playlist</span>
  </div>`;
}

export function paidCourseCard(c) {
  return `<a class="card paid-card" href="${href(`/paid/${c.slug}`)}">
    <div class="paid-card-media">${cover(c)}<span class="paid-badge">${icon("lock")} Paid</span></div>
    <div class="paid-card-body"><p class="paid-level">${c.emoji} ${esc(c.level)} • ${c.lesson_count} hidden lessons</p>
      <h3>${esc(c.name)}</h3><p>${esc(c.description)}</p>
      <div class="paid-card-foot"><b>${money(c.price)}</b><span>View course ${icon("arrow-right")}</span></div>
    </div>
  </a>`;
}

export function paidFolderSection() {
  if (!paidCourses().length) return "";
  return `<section class="section paid-folder"><div class="container">
    ${sectionHeader({ title: `${icon("lock", "red")} Paid`, highlight: "Videos", subtitle: "Private / unlisted courses — alag folder, secure access", action: viewAll("/paid", "Paid Videos Folder") })}
    <div class="paid-grid">${paidCourses().map(paidCourseCard).join("")}</div>
    <p class="paid-folder-note">${icon("info")} Free videos aur playlists pehle ki tarah free hain. Paid courses: <b>Rs. 2,250 each</b> • both courses Rs. 4,500.</p>
  </div></section>`;
}

export function paidPage() {
  return {
    title: "Paid Videos ┃ HNS TV",
    html: `${pageHero("HNS TV Private Library", `Paid <span class="text-gradient">Videos</span>`, "Huroof-e-Sawamit ke private / unlisted courses. Har playlist Rs. 2,250 — Easypaisa se payment, admin verification ke baad access.")}
      <div class="container mt-8">
        <div class="paid-tabs"><a href="${href("/videos")}">${icon("film")} Free Videos</a><a class="active" href="${href("/paid")}">${icon("lock")} Paid Videos <span>2</span></a></div>
        <div class="paid-grid mt-6">${paidCourses().map(paidCourseCard).join("")}</div>
        <div class="paid-how panel mt-8"><h2>Access kaise milega?</h2><div class="paid-steps"><div><b>1</b><span>Account banayein / log in karein</span></div><div><b>2</b><span>Easypaisa par Rs. 2,250 bhejein</span></div><div><b>3</b><span>Transaction ID submit karein — admin verify karega</span></div></div><p>Private YouTube videos ke liye channel owner aapke Google email ko invite karega. Unlisted videos link se khul sakti hain.</p></div>
      </div>`,
  };
}

function statusPanel(order, c) {
  if (!order) return "";
  const approved = order.status === "approved";
  return `<div class="payment-status ${approved ? "approved" : order.status === "rejected" ? "rejected" : "pending"}" role="status">
    <div>${icon(approved ? "circle-check" : order.status === "rejected" ? "x" : "clock")}<b>${approved ? "Payment verified — access granted" : order.status === "rejected" ? "Receipt not verified" : "Awaiting admin verification"}</b></div>
    <p>Reference: <code>${esc(order.id)}</code> · Txn: ${esc(order.transaction_id)}</p>
    ${order.preview ? `<p>Preview receipt only — no payment has been verified or sent.</p>` : `<p>${approved ? "Your access is active. Private videos still require a YouTube invitation." : order.status === "rejected" ? "Please contact HNS TV with your receipt and submit a correct transaction ID." : "Do not send the amount twice. Your receipt is saved securely."}</p>`}
    ${approved ? `<button class="btn btn-navy" type="button" data-paid-open="${esc(c.slug)}">Open playlist on YouTube ${icon("external-link")}</button>` : ""}
  </div>`;
}

export function paidCoursePage(slug) {
  const c = findPaid(slug);
  if (!c) return { title: "Course not found ┃ HNS TV", html: `<div class="container mt-8"><div class="empty"><h3>Course nahi mila</h3><a class="btn btn-navy" href="${href("/paid")}">Paid Videos</a></div></div>` };
  const html = `
    ${pageHero("Private / Unlisted Playlist", `${esc(c.name)} <span class="text-gradient">${money(c.price)}</span>`, c.description)}
    <div class="container mt-8 paid-detail">
      <div class="paid-main">
        <div class="card">${cover(c)}<div class="paid-detail-body"><div class="tags"><span class="tag tag-red">${icon("lock")} Paid Videos</span><span class="tag">${esc(c.level)}</span><span class="tag">${c.lesson_count} hidden lessons</span></div><h2>${esc(c.title)}</h2><p dir="auto" class="paid-urdu">${esc(c.urdu)}</p><p>${esc(c.description)}</p><ul class="paid-features">${c.features.map((f) => `<li>${icon("check")} ${esc(f)}</li>`).join("")}</ul></div></div>
        <div class="panel"><h2 class="panel-title">${icon("lock")} Private videos — access rules</h2><p class="muted mt-6">YouTube says: <b>“2 unavailable videos are hidden.”</b> The titles and videos are not publicly available. We do not invent or expose private video IDs.</p><p class="muted mt-6">After payment verification, the owner must invite your Google/YouTube email if the videos are private. Unlisted videos can be opened with the playlist link.</p></div>
      </div>
      <aside class="card checkout" data-course="${esc(c.slug)}">
        <div class="checkout-head"><span class="easy-logo">easypaisa</span><span>${icon("lock")} Secure receipt</span></div>
        <div class="checkout-price"><span>Course fee</span><b>${money(c.price)}</b><small>One-time payment • PKR</small></div>
        <div class="checkout-number"><span>Easypaisa &amp; WhatsApp number</span><b dir="ltr">${EASYPAISA}</b><button type="button" data-paid-copy>${icon("copy")} Copy number</button></div>
        <div class="checkout-contact-actions">
          <button type="button" class="btn btn-easy" data-open-easy>${icon("easypaisa")} Easypaisa</button>
          <a class="checkout-whatsapp" href="https://wa.me/923442572441?text=${encodeURIComponent(`Assalamualaikum, HNS TV — ${c.name} (${money(c.price)}) ke payment ke baare mein poochna hai.`)}" target="_blank" rel="noopener noreferrer">${icon("whatsapp")} WhatsApp</a>
        </div>
        <p class="checkout-note">Easypaisa → Send Money → <b dir="ltr">${EASYPAISA}</b>. Verify the recipient before sending.</p>
        <div data-paid-status></div>
        ${auth.user ? `<form class="receipt-form" data-receipt><h3>Payment kar di? Receipt submit karein</h3><p>Transaction ID is proof for manual verification — it does not automatically unlock access.</p><label>Transaction ID<input name="transaction_id" required minlength="6" maxlength="64" placeholder="Easypaisa transaction ID" autocomplete="off"></label><label>Sender mobile number<input name="sender_number" type="tel" required placeholder="03XXXXXXXXX" maxlength="15" autocomplete="tel"></label><button type="submit" class="btn btn-navy">Submit receipt ${icon("arrow-right")}</button><p class="receipt-error" hidden></p></form>` : `<div class="paid-login"><p>Receipt submit karne ke liye log in karein.</p><a class="btn btn-navy" href="${authLink("/login", `/paid/${c.slug}`)}">Log in / Create Account ${icon("arrow-right")}</a></div>`}
        <p class="checkout-safe">${icon("lock")} Never share your MPIN, OTP or password. ${state.mode === "server" ? "Receipts are saved securely for admin verification." : "Preview: receipts stay in this browser; no real payment is confirmed."}</p>
      </aside>
    </div>`;
  return {
    title: `${c.name} — ${money(c.price)} ┃ HNS TV`, html,
    mount(root) {
      const status = root.querySelector("[data-paid-status]");
      const form = root.querySelector("[data-receipt]");
      const draw = async () => {
        const j = await paidStatus();
        const order = j.orders.find((o) => o.course_slug === c.slug);
        status.innerHTML = statusPanel(order, c);
        if (form) form.hidden = !!order && order.status !== "rejected";
      };
      void draw();
      root.querySelector("[data-paid-copy]").addEventListener("click", () => copyText(EASYPAISA, "Easypaisa number copied: 03442572441"));
      root.querySelector("[data-open-easy]").addEventListener("click", openEasypaisa);
      if (form) form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const b = form.querySelector('[type="submit"]'); const err = form.querySelector(".receipt-error");
        b.disabled = true; err.hidden = true;
        try {
          const data = Object.fromEntries(new FormData(form)); data.course = c.slug;
          const j = await submitReceipt(data); toast(j.message); await draw();
        } catch (error) { err.textContent = error.message; err.hidden = false; }
        finally { b.disabled = false; }
      });
      root.addEventListener("click", async (e) => {
        const b = e.target.closest("[data-paid-open]"); if (!b) return;
        try {
          const r = await fetch(`/api/paid/access/${encodeURIComponent(b.dataset.paidOpen)}`, { credentials: "same-origin" });
          const j = await r.json(); if (!r.ok) throw new Error(j.error);
          window.open(j.url, "_blank", "noopener");
        } catch (error) { toast(error.message); }
      });
    },
  };
}

export function apkAboutCard() {
  return `<div class="container mt-8"><section class="card apk-about"><div class="apk-about-icon">${icon("smartphone")}</div><div><h2>HNS TV App Install Karein</h2><p>Android APK download karein. File khol kar <b>Install</b> dabayein — home screen par HNS TV ka icon aa jayega.</p><small>Android 5+ • HNS TV ke saare features • Internet required for videos</small></div><div class="apk-about-actions">${state.apk ? `<button type="button" class="btn btn-gradient" data-action="download-apk">${icon("download")} Install App (APK)</button>` : `<a class="btn btn-gradient" href="${href("/app")}">${icon("download")} Install App</a>`}<a href="${href("/app")}" class="apk-help">Android / iPhone instructions →</a></div></section></div>`;
}
