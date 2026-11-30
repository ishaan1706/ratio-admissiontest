import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const DATA_DIR = process.env.DATA_DIR || '/home/ubuntu/lnat-prep-data';
fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, 'ratio.db');

function loadSessionSecret() {
  const secretPath = path.join(DATA_DIR, 'session-secret');
  try {
    return readSessionSecret(secretPath);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const pendingDir = fs.mkdtempSync(path.join(DATA_DIR, '.session-secret-'));
  try {
    const pendingPath = path.join(pendingDir, 'secret');
    fs.writeFileSync(pendingPath, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    try {
      fs.linkSync(pendingPath, secretPath);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    return readSessionSecret(secretPath);
  } finally {
    fs.rmSync(pendingDir, { recursive: true, force: true });
  }
}

function readSessionSecret(secretPath) {
  const secret = fs.readFileSync(secretPath, 'utf8');
  if (!/^[0-9a-f]{64}$/.test(secret)) throw new Error('Invalid persisted session secret');
  return secret;
}

const SESSION_SECRET = process.env.SESSION_SECRET || loadSessionSecret();

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || '';
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const STRIPE_PRICE_SINGLE = process.env.STRIPE_PRICE_SINGLE || '';
const STRIPE_PRICE_BUNDLE = process.env.STRIPE_PRICE_BUNDLE || '';
const APP_URL = process.env.APP_URL || '';
const VALID_TESTS = new Set(['lnat', 'ucat', 'tara', 'esat', 'tmua', 'sat']);
const BUNDLE_ACCESS_CODES = new Set(
  (process.env.RATIO_ACCESS_CODES || 'RATIO-FOUNDER,RATIO-PRO-2026,RATIO-ALL')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
);
const SINGLE_TEST_ACCESS_CODES = new Map([
  ['RATIO-LNAT', 'lnat'],
  ['RATIO-UCAT', 'ucat'],
  ['RATIO-TARA', 'tara'],
  ['RATIO-ESAT', 'esat'],
  ['RATIO-TMUA', 'tmua'],
  ['RATIO-SAT', 'sat'],
]);

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    unlocked_tests TEXT NOT NULL DEFAULT '[]',
    stripe_customer_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sync (
    user_id TEXT PRIMARY KEY,
    payload TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS section_a_attempts (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    label TEXT NOT NULL,
    correct INTEGER NOT NULL,
    total INTEGER NOT NULL,
    projected_42 INTEGER NOT NULL,
    duration_seconds INTEGER NOT NULL,
    skill_breakdown TEXT NOT NULL,
    answers TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS section_b_essays (
    id TEXT PRIMARY KEY,
    prompt_id TEXT NOT NULL,
    prompt_text TEXT NOT NULL,
    set_title TEXT NOT NULL,
    plan_text TEXT NOT NULL,
    essay_text TEXT NOT NULL,
    word_count INTEGER NOT NULL,
    duration_seconds INTEGER NOT NULL,
    rubric_scores TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS lnat_history (
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    id TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, kind, id)
  );

  CREATE TABLE IF NOT EXISTS question_reports (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

// Safe migration for existing databases created before unlocked_tests existed
try {
  const cols = db.prepare('PRAGMA table_info(users)').all();
  if (!cols.some((c) => c.name === 'unlocked_tests')) {
    db.exec("ALTER TABLE users ADD COLUMN unlocked_tests TEXT NOT NULL DEFAULT '[]'");
  }
} catch {
  // ignore if already present
}

function parseUnlockedTests(row) {
  if (!row) return [];
  if (row.plan === 'pro' || row.plan === 'bundle') return ['all'];
  try {
    const parsed = JSON.parse(row.unlocked_tests || '[]');
    if (Array.isArray(parsed)) {
      if (parsed.includes('all')) return ['all'];
      return Array.from(new Set(parsed.filter((t) => VALID_TESTS.has(String(t)))));
    }
  } catch {
    // ignore
  }
  return [];
}

function serializeUser(row) {
  if (!row) return null;
  const unlockedTests = parseUnlockedTests(row);
  const plan = unlockedTests.includes('all')
    ? 'bundle'
    : unlockedTests.length > 0
      ? 'single'
      : 'free';
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    plan,
    unlockedTests,
    created_at: row.created_at,
  };
}

function grantEntitlementBy(column, value, { tier, testId, customerId = null }) {
  const row = db
    .prepare(`SELECT id, plan, unlocked_tests, stripe_customer_id FROM users WHERE ${column} = ?`)
    .get(value);
  if (!row) return null;
  const current = parseUnlockedTests(row);
  let nextTests = current;
  if (tier === 'bundle' || testId === 'all') {
    nextTests = ['all'];
  } else if (VALID_TESTS.has(String(testId || ''))) {
    if (!current.includes('all')) {
      nextTests = Array.from(new Set([...current, String(testId)]));
    }
  }
  const nextPlan = nextTests.includes('all')
    ? 'bundle'
    : nextTests.length > 0
      ? 'single'
      : 'free';
  db.prepare(
    'UPDATE users SET plan = ?, unlocked_tests = ?, stripe_customer_id = COALESCE(?, stripe_customer_id) WHERE id = ?'
  ).run(nextPlan, JSON.stringify(nextTests), customerId, row.id);
  return { plan: nextPlan, unlockedTests: nextTests };
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return keyBuf.length === derived.length && crypto.timingSafeEqual(keyBuf, derived);
}

function signSession(userId) {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 30;
  const body = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.uid || parsed.exp < Date.now()) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

function getSessionUser(req) {
  const cookies = parseCookies(req);
  const uid = verifySession(cookies.ratio_session);
  if (!uid) return null;
  const row = db
    .prepare('SELECT id, email, name, plan, unlocked_tests, stripe_customer_id, created_at FROM users WHERE id = ?')
    .get(uid);
  return serializeUser(row);
}

function setSessionCookie(res, userId) {
  const token = signSession(userId);
  const secure = process.env.NODE_ENV === 'production' && APP_URL.startsWith('https://');
  res.setHeader(
    'Set-Cookie',
    `ratio_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${secure ? '; Secure' : ''}`
  );
}

const app = express();

// Stripe webhook needs raw body for HMAC-SHA256 verification
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  if (!STRIPE_WEBHOOK_SECRET) {
    return res.status(400).json({ error: 'Stripe webhook secret not configured' });
  }
  const sigHeader = req.headers['stripe-signature'] || '';
  const parts = Object.fromEntries(
    String(sigHeader)
      .split(',')
      .map((kv) => kv.split('='))
      .filter((p) => p.length === 2)
  );
  const rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : String(req.body || '');
  const signedPayload = `${parts.t}.${rawBody}`;
  const expected = crypto
    .createHmac('sha256', STRIPE_WEBHOOK_SECRET)
    .update(signedPayload)
    .digest('hex');

  if (!parts.v1 || parts.v1 !== expected) {
    return res.status(400).json({ error: 'Invalid webhook signature' });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event.type === 'checkout.session.completed') {
      const session = event.data?.object;
      const uid = session?.client_reference_id;
      const email = session?.customer_details?.email;
      const customerId = session?.customer || null;
      const tier = session?.metadata?.tier === 'bundle' ? 'bundle' : 'single';
      const testId = String(session?.metadata?.test_id || (tier === 'bundle' ? 'all' : '')).toLowerCase();
      if (uid) {
        grantEntitlementBy('id', uid, { tier, testId, customerId });
      } else if (email) {
        grantEntitlementBy('email', String(email).toLowerCase(), { tier, testId, customerId });
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const sub = event.data?.object;
      if (sub?.customer) {
        db.prepare("UPDATE users SET plan = 'free', unlocked_tests = '[]' WHERE stripe_customer_id = ?").run(
          String(sub.customer)
        );
      }
    }
    res.json({ received: true });
  } catch (err) {
    res.status(400).json({ error: 'Webhook parse error' });
  }
});

app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbPath: DB_PATH,
    stripeConfigured: Boolean(STRIPE_SECRET_KEY && (STRIPE_PRICE_SINGLE || STRIPE_PRICE_BUNDLE)),
  });
});

/* ── Authentication ─────────────────────────────────────────────────────── */
app.get('/api/auth/me', (req, res) => {
  const user = getSessionUser(req);
  res.json({
    user,
    stripeConfigured: Boolean(STRIPE_SECRET_KEY && (STRIPE_PRICE_SINGLE || STRIPE_PRICE_BUNDLE)),
  });
});

app.post('/api/auth/register', (req, res) => {
  const { email, password, name } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim() || cleanEmail.split('@')[0] || 'Student';
  if (!cleanEmail || !cleanEmail.includes('@') || String(password || '').length < 6) {
    return res.status(400).json({ error: 'Enter a valid email and a password of at least 6 characters.' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
  }
  const id = `usr-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO users (id, email, name, password_hash, plan, unlocked_tests, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, cleanEmail, cleanName, hashPassword(String(password)), 'free', '[]', createdAt);

  setSessionCookie(res, id);
  res.status(201).json({
    user: { id, email: cleanEmail, name: cleanName, plan: 'free', unlockedTests: [], created_at: createdAt },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!row || !verifyPassword(String(password || ''), row.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  setSessionCookie(res, row.id);
  res.json({
    user: serializeUser(row),
  });
});

app.post('/api/auth/logout', (_req, res) => {
  res.setHeader('Set-Cookie', 'ratio_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ ok: true });
});

/* ── Cloud Progress Sync ────────────────────────────────────────────────── */
app.get('/api/sync', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const row = db.prepare('SELECT payload, updated_at FROM user_sync WHERE user_id = ?').get(user.id);
  res.json({ payload: row ? JSON.parse(row.payload) : null, updated_at: row?.updated_at || null });
});

app.post('/api/sync', (req, res) => {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const updated_at = new Date().toISOString();
  db.prepare(
    'INSERT OR REPLACE INTO user_sync (user_id, payload, updated_at) VALUES (?, ?, ?)'
  ).run(user.id, JSON.stringify(req.body || {}), updated_at);
  res.json({ ok: true, updated_at });
});

/* ── Billing: Stripe Checkout + Customer Portal + Access Code Redemption ── */
app.post('/api/billing/checkout', async (req, res) => {
  const { tier, testId } = req.body || {}; // 'single' | 'bundle'
  const priceId = tier === 'bundle' ? STRIPE_PRICE_BUNDLE : STRIPE_PRICE_SINGLE;
  if (!STRIPE_SECRET_KEY || !priceId) {
    return res.status(501).json({
      error: 'Stripe is not configured on this server yet.',
      setupRequired: true,
    });
  }
  const user = getSessionUser(req);
  const origin = APP_URL || `${req.protocol}://${req.get('host')}`;
  const params = new URLSearchParams({
    mode: 'payment',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    'metadata[tier]': tier === 'bundle' ? 'bundle' : 'single',
    'metadata[test_id]': String(testId || 'all'),
    success_url: `${origin}/?checkout=success`,
    cancel_url: `${origin}/?checkout=cancelled`,
  });
  if (user) {
    params.set('client_reference_id', user.id);
    params.set('customer_email', user.email);
  }
  try {
    const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return res.status(502).json({ error: data.error?.message || 'Stripe checkout failed' });
    }
    res.json({ url: data.url });
  } catch (err) {
    res.status(502).json({ error: 'Could not reach Stripe API' });
  }
});

app.post('/api/billing/redeem', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const requestedTest = String(req.body?.testId || '').trim().toLowerCase();

  let tier = null;
  let testId = null;
  if (BUNDLE_ACCESS_CODES.has(code)) {
    tier = 'bundle';
    testId = 'all';
  } else if (SINGLE_TEST_ACCESS_CODES.has(code)) {
    tier = 'single';
    testId = SINGLE_TEST_ACCESS_CODES.get(code);
  } else if (code === 'RATIO-SINGLE') {
    if (!VALID_TESTS.has(requestedTest)) {
      return res.status(400).json({ error: 'Select a valid test to redeem a single-test code.' });
    }
    tier = 'single';
    testId = requestedTest;
  } else {
    return res.status(400).json({ error: 'Invalid or expired access code.' });
  }

  const user = getSessionUser(req);
  if (user) {
    const updated = grantEntitlementBy('id', user.id, { tier, testId });
    return res.json({
      ok: true,
      tier,
      plan: updated?.plan || (tier === 'bundle' ? 'bundle' : 'single'),
      unlockedTests: updated?.unlockedTests || (tier === 'bundle' ? ['all'] : [testId]),
    });
  }
  res.json({
    ok: true,
    tier,
    plan: tier === 'bundle' ? 'bundle' : 'single',
    unlockedTests: tier === 'bundle' ? ['all'] : [testId],
  });
});

/* ── LNAT Attempts, Essays & Question Reports ───────────────────────────── */
function requireHistoryOwner(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  const requestedOwner = req.get('X-Ratio-History-Owner');
  if (requestedOwner && requestedOwner !== user.id) {
    return res.status(403).json({ error: 'Account changed' });
  }
  res.set('X-Ratio-History-Owner', user.id);
  res.locals.historyOwner = user.id;
  next();
}

function readLnatHistory(owner, kind, limit) {
  return db.prepare(
    'SELECT payload FROM lnat_history WHERE user_id = ? AND kind = ? ORDER BY created_at DESC LIMIT ?'
  ).all(owner, kind, limit).map(({ payload }) => JSON.parse(payload));
}

function writeLnatHistory(owner, kind, record) {
  db.prepare(
    `INSERT INTO lnat_history (user_id, kind, id, payload, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (user_id, kind, id) DO UPDATE SET payload = excluded.payload, created_at = excluded.created_at`
  ).run(owner, kind, record.id, JSON.stringify(record), record.created_at);
}

app.get('/api/attempts', requireHistoryOwner, (_req, res) => {
  res.json(readLnatHistory(res.locals.historyOwner, 'attempts', 50));
});

app.post('/api/attempts', requireHistoryOwner, (req, res) => {
  const {
    id,
    mode,
    label,
    correct,
    total,
    projected_42,
    duration_seconds,
    skill_breakdown,
    answers,
    question_ids,
  } = req.body || {};

  if (!id || !mode || typeof correct !== 'number' || typeof total !== 'number' ||
      (question_ids !== undefined &&
        (!Array.isArray(question_ids) || question_ids.some((id) => typeof id !== 'string')))) {
    return res.status(400).json({ error: 'Invalid attempt payload' });
  }

  const created_at = new Date().toISOString();
  writeLnatHistory(res.locals.historyOwner, 'attempts', {
    id: String(id),
    mode: String(mode),
    label: String(label || mode),
    correct: Math.round(correct),
    total: Math.round(total),
    projected_42: Math.round(projected_42 || 0),
    duration_seconds: Math.round(duration_seconds || 0),
    skill_breakdown: skill_breakdown || {},
    answers: answers || {},
    question_ids,
    created_at,
  });

  res.status(201).json({ id, created_at });
});

app.get('/api/essays', requireHistoryOwner, (_req, res) => {
  res.json(readLnatHistory(res.locals.historyOwner, 'essays', 30));
});

app.post('/api/essays', requireHistoryOwner, (req, res) => {
  const {
    id,
    prompt_id,
    prompt_text,
    set_title,
    plan_text,
    essay_text,
    word_count,
    duration_seconds,
    rubric_scores,
  } = req.body || {};

  if (!id || !prompt_id || typeof essay_text !== 'string') {
    return res.status(400).json({ error: 'Invalid essay payload' });
  }

  const created_at = new Date().toISOString();
  writeLnatHistory(res.locals.historyOwner, 'essays', {
    id: String(id),
    prompt_id: String(prompt_id),
    prompt_text: String(prompt_text || ''),
    set_title: String(set_title || ''),
    plan_text: String(plan_text || ''),
    essay_text,
    word_count: Math.round(word_count || 0),
    duration_seconds: Math.round(duration_seconds || 0),
    rubric_scores: rubric_scores || {},
    created_at,
  });

  res.status(201).json({ id, created_at });
});

app.post('/api/reports', (req, res) => {
  const { question_id, reason, note } = req.body || {};
  if (!question_id || !reason) {
    return res.status(400).json({ error: 'Missing question_id or reason' });
  }
  const id = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const created_at = new Date().toISOString();
  db.prepare(
    `INSERT INTO question_reports (id, question_id, reason, note, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, String(question_id), String(reason), String(note || ''), created_at);
  res.status(201).json({ id, created_at });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '1h' }));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(503).send('Build not found. Run npm run build first.');
  });
}

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ratio Studio server listening on http://0.0.0.0:${PORT}`);
});
