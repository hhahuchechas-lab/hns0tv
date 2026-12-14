/* =============================================================================
   auth-ui.js — HNS TV account pages (same navy / red / orange design)
   ============================================================================= */
import { icon } from "./icons.js";
import { SITE, state, esc, href, navigate, toast } from "./core.js";
import { auth, authLink, safeNext } from "./auth.js";

const labels = {
  login: { title: "Welcome back", kicker: "HNS TV Account", sub: "Log in to continue your journey with HNS TV.", button: "Log in", icon: "user" },
  signup: { title: "Create your account", kicker: "Join HNS TV", sub: "A free account. A world of knowledge. Shuru karein.", button: "Create Account", icon: "user" },
  "forgot-password": { title: "Forgot password?", kicker: "Account Recovery", sub: "Enter your email and we’ll send you a secure reset link.", button: "Send reset link", icon: "mail" },
  "reset-password": { title: "Set a new password", kicker: "Secure Reset", sub: "Choose a strong password that you haven’t used before.", button: "Reset Password", icon: "lock" },
};

const field = (name, label, type, placeholder, extra = "") => {
  const password = type === "password";
  const iconName = password ? "lock" : name === "email" ? "mail" : "user";
  return `<div class="auth-field" data-field="${name}">
    <label for="auth-${name}">${label}</label>
    <div class="auth-input-wrap">${icon(iconName)}
      <input id="auth-${name}" name="${name}" type="${type}" placeholder="${esc(placeholder)}" ${extra} ${password ? 'maxlength="128"' : name === "email" ? 'maxlength="254"' : 'maxlength="80"'} aria-describedby="error-${name}">
      ${password ? `<button type="button" class="password-toggle" data-password-toggle="${name}" aria-label="Show password" aria-pressed="false">${icon("eye")}</button>` : ""}
    </div>
    <p class="field-error" id="error-${name}" hidden></p>
  </div>`;
};

function strengthMeter() {
  return `<div class="password-strength" data-strength hidden><div class="strength-bars"><i></i><i></i><i></i><i></i></div><span>Use 8+ characters</span></div>`;
}

function sectionName(next) {
  const section = next.split("?")[0].replace(/^\//, "").split("/")[0];
  return ({ live: "Live TV", shorts: "YouTube Shorts", videos: "Videos", series: "Playlists", playlists: "Playlists", watch: "this video", search: "video search" })[section] || "all videos and playlists";
}

export function authPage(kind = "login", query = new URLSearchParams()) {
  if (kind === "register") kind = "signup";
  if (!labels[kind]) kind = "login";
  const l = labels[kind];
  const next = safeNext(query.get("next") || "/");
  const token = query.get("token") || "";
  const reset = kind === "reset-password";
  const forgot = kind === "forgot-password";
  const signup = kind === "signup";
  const login = kind === "login";
  const target = sectionName(next);
  const title = next !== "/" && login ? "Log in to continue" : l.title;
  const sub = next !== "/" && login ? `Create a free account or log in to access ${target}.` : l.sub;
  const formFields = signup
    ? field("name", "Full Name", "text", "Your full name", 'required minlength="2" autocomplete="name"') + field("email", "Email Address", "email", "you@example.com", 'required autocomplete="email"') + field("password", "Password", "password", "At least 8 characters", 'required minlength="8" autocomplete="new-password"') + strengthMeter() + field("confirm_password", "Confirm Password", "password", "Enter your password again", 'required minlength="8" autocomplete="new-password"')
    : login
      ? field("email", "Email Address", "email", "you@example.com", 'required autocomplete="username"') + field("password", "Password", "password", "Enter your password", 'required autocomplete="current-password"')
      : forgot
        ? field("email", "Email Address", "email", "you@example.com", 'required autocomplete="email"')
        : field("password", "New Password", "password", "At least 8 characters", 'required minlength="8" autocomplete="new-password"') + strengthMeter() + field("confirm_password", "Confirm Password", "password", "Enter your new password again", 'required minlength="8" autocomplete="new-password"');

  const html = `<section class="auth-shell container">
    <div class="auth-card">
      <aside class="auth-aside pattern">
        <a class="auth-brand" href="${href("/")}"><img src="${esc(state.images.logo)}" alt="HNS TV" referrerpolicy="no-referrer"><span>HNS <b>TV</b></span></a>
        <p class="auth-eyebrow">${esc(l.kicker)}</p>
        <h2>Ilm ki roshni,<br><span class="text-gradient">har dil tak.</span></h2>
        <p class="auth-motto" dir="rtl">${SITE.motto}</p>
        <ul class="auth-benefits">
          <li>${icon("check")} All videos &amp; complete playlists</li>
          <li>${icon("check")} Live TV &amp; YouTube Shorts</li>
          <li>${icon("check")} Saved videos &amp; watch history</li>
          <li>${icon("check")} Free to join. Always.</li>
        </ul>
        <p class="auth-aside-foot">${esc(state.channel.handle || "@HNStvIslamic")} • ${esc(state.channel.subscribers || "")} subscribers</p>
      </aside>
      <div class="auth-main">
        <div class="auth-top"><a href="${href("/")}">← Back to Home</a><span>${icon("lock")} Secure account</span></div>
        <div class="auth-heading"><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>
        ${reset && !token ? `<div class="auth-notice error" role="alert">This reset link is missing or invalid. <a href="${href("/forgot-password")}">Request a new reset link</a>.</div>` : ""}
        <div class="auth-notice error" data-auth-error role="alert" hidden></div>
        <form class="auth-form" data-auth-form="${kind}" novalidate>
          ${reset ? `<input type="hidden" name="token" value="${esc(token)}">` : ""}
          ${formFields}
          ${login ? `<div class="auth-options"><label><input type="checkbox" name="remember" checked> Remember me</label><a href="${href("/forgot-password")}">Forgot password?</a></div>` : ""}
          <button type="submit" class="btn btn-gradient auth-submit"${reset && !token ? " disabled" : ""}><span>${l.button}</span>${icon("arrow-right")}</button>
        </form>
        <div class="auth-success" data-auth-success hidden aria-live="polite"></div>
        ${login ? `<p class="auth-switch">No account yet? <a href="${authLink("/signup", next)}">Create Account</a></p>` : signup ? `<p class="auth-switch">Already have an account? <a href="${authLink("/login", next)}">Log in</a></p>` : `<p class="auth-switch"><a href="${authLink("/login", next)}">← Back to Log in</a></p>`}
        ${auth.preview ? `<p class="preview-note">${icon("info")} <span><b>Preview mode:</b> accounts stay in this browser. Passwords are hashed; this is not a server account. Use the connected HNS TV website for a shared account.</span></p>` : `<p class="auth-privacy">${icon("lock")} Passwords are securely hashed and your account details stay private.</p>`}
      </div>
    </div>
  </section>`;

  return {
    title: `${l.title} ┃ HNS TV`,
    html,
    mount(root) {
      const form = root.querySelector("[data-auth-form]");
      const alert = root.querySelector("[data-auth-error]");
      const success = root.querySelector("[data-auth-success]");
      const submit = form.querySelector('[type="submit"]');
      const strength = root.querySelector("[data-strength]");
      const clearErrors = () => {
        alert.hidden = true; alert.textContent = "";
        root.querySelectorAll(".field-error").forEach((p) => { p.hidden = true; p.textContent = ""; });
        root.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
      };
      const showError = (message, fields = {}) => {
        alert.textContent = message; alert.hidden = false;
        for (const [key, text] of Object.entries(fields)) {
          const p = root.querySelector(`#error-${key}`);
          const input = form.querySelector(`[name="${key}"]`);
          if (p) { p.textContent = text; p.hidden = false; }
          if (input) input.setAttribute("aria-invalid", "true");
        }
        if (Object.keys(fields).length) form.querySelector(`[name="${Object.keys(fields)[0]}"]`)?.focus();
      };
      form.addEventListener("input", (e) => {
        const f = e.target.closest("[data-field]");
        if (f) { const p = f.querySelector(".field-error"); if (p) p.hidden = true; e.target.removeAttribute("aria-invalid"); }
        if (strength && e.target.name === "password") {
          const p = e.target.value;
          strength.hidden = !p;
          const score = p.length >= 8 ? 1 + Number(/[a-z]/.test(p) && /[A-Z]/.test(p)) + Number(/\d/.test(p)) + Number(/[^a-zA-Z0-9]/.test(p)) : 0;
          strength.dataset.score = String(score);
          strength.querySelector("span").textContent = ["Use 8+ characters", "Good start", "Good", "Strong", "Very strong"][score];
        }
      });
      root.querySelectorAll("[data-password-toggle]").forEach((b) => b.addEventListener("click", () => {
        const input = form.querySelector(`[name="${b.dataset.passwordToggle}"]`);
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        b.setAttribute("aria-label", show ? "Hide password" : "Show password");
        b.setAttribute("aria-pressed", String(show));
        b.innerHTML = icon(show ? "eye-off" : "eye");
      }));
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); clearErrors();
        const data = Object.fromEntries(new FormData(form));
        data.remember = form.querySelector('[name="remember"]')?.checked ?? true;
        const fields = {};
        if (signup && String(data.name || "").trim().length < 2) fields.name = "Enter your full name.";
        if (!reset && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email || "").trim())) fields.email = "Enter a valid email address.";
        if (signup || reset) {
          if (String(data.password || "").length < 8) fields.password = "Use at least 8 characters.";
          if (data.confirm_password !== data.password) fields.confirm_password = "Passwords do not match.";
        } else if (login && !data.password) fields.password = "Enter your password.";
        if (Object.keys(fields).length) { showError("Please check the highlighted fields.", fields); return; }
        submit.disabled = true; submit.querySelector("span").textContent = forgot ? "Sending…" : signup ? "Creating account…" : reset ? "Saving…" : "Logging in…";
        try {
          const result = await (signup ? auth.signup(data) : forgot ? auth.forgot(data) : reset ? auth.reset(data) : auth.login(data));
          if (forgot) {
            form.hidden = true; success.hidden = false;
            success.innerHTML = `<span class="success-icon">${icon("mail")}</span><h2>Check your inbox</h2><p>${esc(result.message || "If an account exists, a reset link will be sent.")}</p>${result.previewLink ? `<div class="preview-inbox"><b>Preview inbox</b><p>No email is sent in preview mode. Use this one-time link to test the reset flow.</p><a class="btn btn-navy" href="${esc(result.previewLink)}">Open reset link ${icon("arrow-right")}</a></div>` : !auth.preview && !auth.mailConfigured ? `<p class="muted small">Email delivery is not configured on this server. Ask the administrator to configure SMTP.</p>` : ""}`;
            return;
          }
          if (reset) {
            form.hidden = true; success.hidden = false;
            success.innerHTML = `<span class="success-icon">${icon("check")}</span><h2>Password updated</h2><p>You can now log in with your new password.</p><a class="btn btn-navy" href="${authLink("/login", next)}">Log in ${icon("arrow-right")}</a>`;
            toast("✅ Password updated. Please log in.");
            return;
          }
          toast(signup ? "✅ Account created. Welcome to HNS TV!" : `Welcome back, ${result.user.name.split(" ")[0]}!`);
          navigate(next);
        } catch (err) {
          showError(err.message || "Something went wrong. Please try again.", err.fields || {});
        } finally {
          submit.disabled = false; submit.querySelector("span").textContent = l.button;
        }
      });
    },
  };
}

export function renderAccount() {
  const area = document.getElementById("account-area");
  const drawer = document.getElementById("drawer-account");
  if (area) {
    if (auth.user) {
      const initials = auth.user.name.split(" ").filter(Boolean).slice(0, 2).map((n) => n[0]).join("").toUpperCase();
      area.innerHTML = `<button type="button" class="account-trigger" data-action="account-menu" aria-expanded="false" aria-label="Account menu"><span class="account-avatar">${esc(initials)}</span><span class="account-name">${esc(auth.user.name.split(" ")[0])}</span>${icon("chevron-down")}</button>
        <div class="account-menu" id="account-menu" hidden><div class="account-menu-head"><b>${esc(auth.user.name)}</b><span>${esc(auth.user.email)}</span></div><a href="${href("/my-list")}">${icon("bookmark")} Meri List</a><button type="button" data-action="logout">${icon("log-out")} Logout</button></div>`;
    } else {
      area.innerHTML = `<a class="account-mobile icon-btn" href="${href("/login")}" aria-label="Log in">${icon("user")}</a><a class="btn btn-soft account-login" href="${href("/login")}">Log in</a><a class="btn btn-navy account-signup" href="${href("/signup")}">Sign up</a>`;
    }
  }
  if (drawer) {
    drawer.innerHTML = auth.user
      ? `<div class="drawer-user"><b>${esc(auth.user.name)}</b><span>${esc(auth.user.email)}</span></div><button type="button" data-action="logout">${icon("log-out")} Logout</button>`
      : `<div class="drawer-auth-links"><a href="${href("/login")}">${icon("user")} Log in</a><a href="${href("/signup")}">Create Account ${icon("arrow-right")}</a></div>`;
  }
}
