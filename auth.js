/* =============================================================================
   auth.js — HNS TV authentication
   JavaScript server: secure sessions + SQLite. Static preview: IndexedDB with
   salted PBKDF2 hashes (explicitly labelled, not a replacement for the backend).
   Passwords are never stored in plaintext, logs, URLs or source-code bundles.
   ============================================================================= */
import { state, href } from "./core.js";

export const AUTH_PATHS = new Set(["login", "signup", "register", "forgot-password", "reset-password", "logout"]);
export const PROTECTED = new Set(["live", "shorts", "videos", "series", "playlists", "watch", "search"]);
const TOKEN_KEY = "hnstv:preview-session";
const SESSION_MS = 7 * 86400000;
const RESET_MS = 20 * 60000;
const listeners = new Set();
let mode = "static";
let csrf = "";
let dbPromise = null;
let ready = false;
let initialized = false;
const attempts = new Map();

export const auth = {
  get user() { return state.user || null; },
  get ready() { return ready; },
  get csrf() { return csrf; },
  get preview() { return mode !== "server"; },
  get mailConfigured() { return !!state.mailConfigured; },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  init: initAuth,
  signup: (data) => action("signup", data),
  login: (data) => action("login", data),
  logout: () => action("logout", {}),
  forgot: (data) => action("forgot-password", data),
  reset: (data) => action("reset-password", data),
};

function notify() { listeners.forEach((fn) => fn(state.user)); }
function setUser(user) { state.user = user || null; notify(); }

export function safeNext(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.length > 500 || /[\u0000-\u001f]/.test(value)) return "/";
  const path = value.split("?")[0];
  const section = path.replace(/^\//, "").split("/")[0];
  if (AUTH_PATHS.has(section) || ["admin", "api", "static", "download"].includes(section)) return "/";
  return value;
}

export const protectedRoute = (route) => PROTECTED.has(route.segments[0]);
export const authLink = (path = "/login", next = "/") => href(`${path}${safeNext(next) !== "/" ? `?next=${encodeURIComponent(safeNext(next))}` : ""}`);

export function routeTarget(route) {
  const query = route.query.toString();
  return route.path + (query ? `?${query}` : "");
}

export class AuthError extends Error {
  constructor(message, fields = {}, status = 400) { super(message); this.fields = fields; this.status = status; }
}

function normalizeEmail(value) { return String(value || "").trim().toLowerCase(); }
function validateEmail(email) { return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }
function validate(data, kind) {
  const fields = {};
  const email = normalizeEmail(data.email);
  if (kind !== "reset-password") {
    if (!validateEmail(email)) fields.email = "Enter a valid email address.";
  }
  if (kind === "signup") {
    const name = String(data.name || "").trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 80) fields.name = "Enter your full name (2–80 characters).";
  }
  if (kind === "signup" || kind === "reset-password") {
    const password = String(data.password || "");
    if (password.length < 8) fields.password = "Use at least 8 characters.";
    else if (password.length > 128) fields.password = "Use at most 128 characters.";
    if (!data.confirm_password || data.confirm_password !== password) fields.confirm_password = "Passwords do not match.";
  } else if (kind === "login") {
    if (!data.password) fields.password = "Enter your password.";
  }
  if (Object.keys(fields).length) throw new AuthError("Please check the highlighted fields.", fields);
  return { ...data, email };
}

/* -------------------------------------------------------------------------- */
/*  Preview database — IndexedDB, PBKDF2 (no plaintext passwords)              */
/* -------------------------------------------------------------------------- */
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("Browser storage unavailable")); return; }
    const req = indexedDB.open("hnstv-preview-auth", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("accounts", { keyPath: "email" });
      db.createObjectStore("sessions", { keyPath: "tokenHash" });
      db.createObjectStore("resets", { keyPath: "tokenHash" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Browser storage unavailable"));
  });
  return dbPromise;
}

async function dbOp(store, method, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, method === "get" || method === "getAll" ? "readonly" : "readwrite");
    const req = tx.objectStore(store)[method](...(value === undefined ? [] : [value]));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (s) => new Uint8Array(s.match(/.{2}/g).map((b) => parseInt(b, 16)));
function randomToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return hex(b);
}
async function digest(text) {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
async function passwordHash(password, salt = randomToken().slice(0, 32)) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: fromHex(salt), iterations: 210000, hash: "SHA-256" }, key, 256);
  return { salt, hash: hex(bits) };
}
function equal(a, b) { return typeof a === "string" && typeof b === "string" && a.length === b.length && a.split("").reduce((n, c, i) => n | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0; }
function publicUser(account) { return account ? { id: account.id, name: account.name, email: account.email } : null; }
function storedToken() { try { return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY); } catch { return null; } }
function saveToken(token, remember) {
  try {
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY);
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  } catch { /* private mode */ }
}
function clearToken() { try { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } }

async function createPreviewSession(account, remember) {
  const token = randomToken();
  await dbOp("sessions", "put", { tokenHash: await digest(token), email: account.email, expires: Date.now() + SESSION_MS });
  saveToken(token, remember !== false);
  return publicUser(account);
}

async function revokePreviewSessions(email) {
  const all = await dbOp("sessions", "getAll");
  for (const s of all.filter((s) => s.email === email)) await dbOp("sessions", "delete", s.tokenHash);
}

async function restorePreview() {
  const token = storedToken();
  if (!token) return null;
  try {
    const s = await dbOp("sessions", "get", await digest(token));
    if (!s || s.expires < Date.now()) { clearToken(); return null; }
    return publicUser(await dbOp("accounts", "get", s.email));
  } catch { clearToken(); return null; }
}

function previewLimit(key) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (entry && now - entry.at < 900000 && entry.n >= 8) throw new AuthError("Too many attempts. Please try again in 15 minutes.", {}, 429);
  attempts.set(key, { at: entry && now - entry.at < 900000 ? entry.at : now, n: entry && now - entry.at < 900000 ? entry.n + 1 : 1 });
}

async function previewAction(kind, data) {
  if (!window.crypto?.subtle) throw new AuthError("Open this website on HTTPS or localhost to create a secure preview account.");
  if (kind === "logout") {
    const token = storedToken();
    if (token) await dbOp("sessions", "delete", await digest(token));
    clearToken();
    return { user: null, ok: true };
  }
  data = validate(data, kind);
  if (kind === "signup") {
    const old = await dbOp("accounts", "get", data.email);
    if (old) throw new AuthError("Unable to create an account with this email. Please log in or reset your password.", { email: "This email is already registered." }, 409);
    const account = { id: randomToken().slice(0, 16), email: data.email, name: data.name.trim().replace(/\s+/g, " "), ...await passwordHash(data.password), created: Date.now() };
    await dbOp("accounts", "put", account);
    return { user: await createPreviewSession(account, data.remember), ok: true };
  }
  if (kind === "login") {
    previewLimit(data.email);
    const account = await dbOp("accounts", "get", data.email);
    const hash = await passwordHash(data.password, account?.salt || "00000000000000000000000000000000");
    if (!account || !equal(hash.hash, account.hash)) throw new AuthError("Email or password is incorrect.", {}, 401);
    attempts.delete(data.email);
    return { user: await createPreviewSession(account, data.remember), ok: true };
  }
  if (kind === "forgot-password") {
    previewLimit("reset:" + data.email);
    const account = await dbOp("accounts", "get", data.email);
    let previewLink = null;
    if (account) {
      const token = randomToken();
      for (const r of await dbOp("resets", "getAll")) if (r.email === data.email) await dbOp("resets", "delete", r.tokenHash);
      await dbOp("resets", "put", { tokenHash: await digest(token), email: data.email, expires: Date.now() + RESET_MS });
      previewLink = href(`/reset-password?token=${token}`);
    }
    return { ok: true, previewLink, message: "If an account exists for this email, reset instructions will be sent." };
  }
  if (kind === "reset-password") {
    const token = String(data.token || "");
    if (token.length < 32) throw new AuthError("This reset link is invalid or expired. Request a new one.");
    const reset = await dbOp("resets", "get", await digest(token));
    if (!reset || reset.expires < Date.now()) throw new AuthError("This reset link is invalid or expired. Request a new one.");
    const account = await dbOp("accounts", "get", reset.email);
    if (!account) throw new AuthError("This reset link is invalid or expired. Request a new one.");
    await dbOp("accounts", "put", { ...account, ...await passwordHash(data.password) });
    await dbOp("resets", "delete", reset.tokenHash);
    await revokePreviewSessions(account.email);
    clearToken();
    return { user: null, ok: true, message: "Password updated. Log in with your new password." };
  }
  throw new AuthError("Unknown request.");
}

/* -------------------------------------------------------------------------- */
/*  JavaScript server adapter                                                               */
/* -------------------------------------------------------------------------- */
async function serverAction(kind, data) {
  const res = await fetch(`/api/auth/${kind}`, {
    method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
    body: JSON.stringify(data),
  });
  const j = await res.json().catch(() => ({}));
  if (j.csrf) csrf = j.csrf;
  if (!res.ok) throw new AuthError(j.error || "Something went wrong. Please try again.", j.fields || {}, res.status);
  return j;
}

async function action(kind, data) {
  const j = mode === "server" ? await serverAction(kind, data) : await previewAction(kind, data);
  if (Object.prototype.hasOwnProperty.call(j, "user")) setUser(j.user);
  return j;
}

export async function initAuth(cfg) {
  if (initialized) return;
  initialized = true;
  mode = cfg.mode === "server" ? "server" : "static";
  csrf = cfg.csrf || "";
  state.mailConfigured = !!cfg.mail_configured;
  state.user = cfg.user || null;
  try {
    const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
    const j = response.ok ? await response.json() : null;
    if (j?.server) { mode = "server"; state.mode = "server"; csrf = j.csrf || ""; state.user = j.user || null; ready = true; notify(); return; }
  } catch { /* static preview */ }
  if (mode === "server" || !storedToken()) { ready = true; notify(); return; }
  ready = false;
  try { state.user = await restorePreview(); } catch { state.user = null; }
  ready = true;
  notify();
}

export async function refreshSession() {
  if (mode !== "server") return;
  try {
    const res = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return;
    const j = await res.json();
    csrf = j.csrf || csrf;
    if (j.user?.id !== state.user?.id) setUser(j.user || null);
  } catch { /* offline — keep the current UI; backend still enforces access */ }
}
