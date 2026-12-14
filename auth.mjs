import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

const HASH = 'sha256';
const SESSION_SECONDS = 7 * 86400;
const RESET_SECONDS = 1200;
const emailValid = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
const digest = (s) => crypto.createHash(HASH).update(s).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const SCRYPT = { N:32768, r:8, p:1, maxmem:64 * 1024 * 1024 };
const hashPassword = (password) => { const salt = crypto.randomBytes(16).toString('hex'); return `scrypt$${salt}$${crypto.scryptSync(password, salt, 64, SCRYPT).toString('hex')}`; };
const checkPassword = (password, hash) => { const [type, salt, value] = (hash || '').split('$'); if (type !== 'scrypt' || !salt || !value) return false; const got = crypto.scryptSync(password, salt, 64, SCRYPT); const expected = Buffer.from(value, 'hex'); return got.length === expected.length && crypto.timingSafeEqual(got, expected); };
const dummyHash = hashPassword(token());
const publicUser = (row) => row ? { id: row.id, name: row.name, email: row.email } : null;

export function authModule(db, opts = {}) {
  const cookieName = 'hnstv_session';
  const csrfName = 'hnstv_csrf';
  const secure = !!opts.secure;
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_SECONDS * 1000 };
  const getUser = (req) => {
    const value = req.cookies?.[cookieName];
    if (!value) return null;
    return publicUser(db.get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?', [digest(value), Date.now()]));
  };
  const csrf = (req, res) => {
    if (!req.cookies?.[csrfName]) res.cookie(csrfName, token(), { ...cookieOptions, maxAge: 86400000 });
    return req.cookies?.[csrfName] || res.getHeader('Set-Cookie')?.toString().match(/hnstv_csrf=([^;]+)/)?.[1] || '';
  };
  const csrfCheck = (req, res, next) => {
    const sent = req.headers['x-csrf-token']; const expected = req.cookies?.[csrfName];
    if (!sent || !expected || sent.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected))) return res.status(403).json({ error: 'Security check failed. Refresh and try again.' });
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request denied.' });
    next();
  };
  const limit = (key, max = 8, seconds = 900) => {
    const now = Date.now(), row = db.get('SELECT * FROM limits WHERE key=?', [key]);
    if (!row || now - row.start >= seconds * 1000) { db.run('INSERT OR REPLACE INTO limits (key,start,attempts) VALUES (?,?,1)', [key, now]); return 0; }
    if (row.attempts >= max) return Math.ceil((seconds * 1000 - (now - row.start)) / 1000);
    db.run('UPDATE limits SET attempts=attempts+1 WHERE key=?', [key]); return 0;
  };
  const issue = (req, res, user) => {
    const value = token(); db.run('INSERT INTO sessions VALUES (?,?,?)', [digest(value), user.id, Date.now() + SESSION_SECONDS * 1000]);
    res.cookie(cookieName, value, cookieOptions);
    const nextCsrf = token(); res.cookie(csrfName, nextCsrf, { ...cookieOptions, maxAge: 86400000 });
    return { user: publicUser(user), csrf: nextCsrf, ok: true };
  };
  const revoke = (req, res) => { const value = req.cookies?.[cookieName]; if (value) db.run('DELETE FROM sessions WHERE token_hash=?', [digest(value)]); res.clearCookie(cookieName, { path: '/' }); };
  const requireUser = (req, res, next) => { req.user = getUser(req); if (!req.user) return res.status(401).json({ error: 'Please log in to continue.', code: 'AUTH_REQUIRED' }); next(); };
  const validate = (data, signup = false) => {
    const email = String(data.email || '').trim().toLowerCase(), password = String(data.password || ''), fields = {};
    if (!emailValid(email)) fields.email = 'Enter a valid email address.';
    if (!password) fields.password = 'Enter your password.';
    if (password.length > 128) fields.password = 'Use at most 128 characters.';
    if (signup) { if (String(data.name || '').trim().length < 2) fields.name = 'Enter your full name.'; if (password.length < 8) fields.password = 'Use at least 8 characters.'; if (data.confirm_password !== password) fields.confirm_password = 'Passwords do not match.'; }
    return { email, password, fields };
  };
  const sendReset = async (email, resetToken) => {
    const link = `${opts.publicUrl || 'http://localhost:5000'}/#/reset-password?token=${resetToken}`;
    if (opts.smtpHost) {
      const transport = nodemailer.createTransport({ host: opts.smtpHost, port: opts.smtpPort || 587, secure: opts.smtpSecure || false, auth: opts.smtpUser ? { user: opts.smtpUser, pass: opts.smtpPassword } : undefined });
      await transport.sendMail({ from: opts.mailFrom || opts.smtpUser, to: email, subject: 'Reset your HNS TV password', text: `Assalamualaikum,\n\nReset your HNS TV password: ${link}\n\nThis link expires in 20 minutes. If you did not request it, ignore this email.` });
    } else if (opts.devMail) {
      fs.mkdirSync(opts.dataDir || 'data', { recursive: true }); fs.writeFileSync(path.join(opts.dataDir || 'data', 'reset-outbox.txt'), `${email}\n${link}\n`, { mode: 0o600 });
    }
  };
  const routes = (app) => {
    app.get('/api/auth/session', (req, res) => { res.set('Cache-Control', 'private, no-store'); res.json({ server: true, user: getUser(req), csrf: csrf(req, res) }); });
    app.post('/api/auth/signup', csrfCheck, (req, res) => {
      const data = req.body || {}, v = validate(data, true); if (Object.keys(v.fields).length) return res.status(400).json({ error: 'Please check the highlighted fields.', fields: v.fields });
      if (db.get('SELECT id FROM users WHERE email=?', [v.email])) return res.status(409).json({ error: 'This email is already registered.', fields: { email: 'This email is already registered.' } });
      db.run('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)', [String(data.name).trim(), v.email, hashPassword(v.password)]);
      const user = db.get('SELECT * FROM users WHERE email=?', [v.email]); res.status(201).json(issue(req, res, user));
    });
    app.post('/api/auth/login', csrfCheck, (req, res) => {
      const v = validate(req.body || {}); if (Object.keys(v.fields).length) return res.status(400).json({ error: 'Please check the highlighted fields.', fields: v.fields });
      const wait = limit(`login:${digest(req.ip)}:${digest(v.email)}`); if (wait) return res.status(429).set('Retry-After', String(wait)).json({ error: 'Too many attempts. Try again later.' });
      const user = db.get('SELECT * FROM users WHERE email=?', [v.email]); const valid = checkPassword(v.password, user?.password_hash || dummyHash);
      if (!user || !valid) return res.status(401).json({ error: 'Email or password is incorrect.' });
      revoke(req, res); res.json(issue(req, res, user));
    });
    app.post('/api/auth/logout', csrfCheck, (req, res) => { revoke(req, res); res.json({ ok: true, user: null, csrf: csrf(req, res) }); });
    app.post('/api/auth/forgot-password', csrfCheck, async (req, res) => {
      const email = String(req.body?.email || '').trim().toLowerCase(); if (!emailValid(email)) return res.status(400).json({ error: 'Enter a valid email address.', fields: { email: 'Enter a valid email address.' } });
      const wait = limit(`reset:${digest(req.ip)}`, 5); if (wait) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
      const user = db.get('SELECT id FROM users WHERE email=?', [email]);
      if (user) { const t = token(); db.run('DELETE FROM resets WHERE user_id=?', [user.id]); db.run('INSERT INTO resets (token_hash,user_id,expires) VALUES (?,?,?)', [digest(t), user.id, Date.now() + RESET_SECONDS * 1000]); await sendReset(email, t).catch(() => {}); }
      res.json({ ok: true, message: 'If an account exists for this email, a reset link will be sent. Check your inbox and spam folder.' });
    });
    app.post('/api/auth/reset-password', csrfCheck, (req, res) => {
      const { token: t, password, confirm_password } = req.body || {};
      if (!t || String(t).length < 32) return res.status(400).json({ error: 'This reset link is invalid or expired.' });
      if (String(password || '').length < 8 || password !== confirm_password) return res.status(400).json({ error: 'Use at least 8 characters and matching passwords.' });
      const row = db.get('SELECT * FROM resets WHERE token_hash=? AND expires>? AND used=0', [digest(t), Date.now()]);
      if (!row) return res.status(400).json({ error: 'This reset link is invalid or expired.' });
      db.run('UPDATE users SET password_hash=? WHERE id=?', [hashPassword(password), row.user_id]); db.run('UPDATE resets SET used=1 WHERE token_hash=?', [digest(t)]); db.run('DELETE FROM sessions WHERE user_id=?', [row.user_id]); revoke(req, res);
      res.json({ ok: true, user: null, message: 'Password updated. Log in with your new password.' });
    });
  };
  return { getUser, requireUser, csrf, csrfCheck, routes };
}
