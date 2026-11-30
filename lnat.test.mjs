import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer as createPortServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let passages;
let essays;

before(async () => {
  vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null },
  });
  passages = await vite.ssrLoadModule('/src/data/passages.ts');
  essays = await vite.ssrLoadModule('/src/data/essays.ts');
});

after(async () => vite?.close());

test('mock exam frames select their exam typography rather than the site fonts', async () => {
  const { PearsonVueShell, BluebookShell } = await vite.ssrLoadModule('/src/components/OfficialExamChrome.tsx');
  const { ExamSimulator } = await vite.ssrLoadModule('/src/components/ExamSimulator.tsx');
  const { LnatMockEssay } = await vite.ssrLoadModule('/src/components/LnatMockEssay.tsx');
  const noop = () => {};
  const chrome = {
    questionIndex: 0, totalQuestions: 1, secondsLeft: 60, navItems: [],
    onJump: noop, onPrev: noop, onNext: noop, onFinish: noop, onExit: noop,
  };
  const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));
  assert.match(render(PearsonVueShell, {
    ...chrome, examLabel: 'UCAT', sectionLabel: 'Verbal Reasoning', isFlagged: false, onToggleFlag: noop,
  }), /^<div class="exam-pearson\s/);
  assert.match(render(BluebookShell, {
    ...chrome, sectionTitle: 'Reading and Writing',
  }), /^<div class="exam-bluebook\s/);

  const mock = passages.LNAT_MOCKS[0];
  assert.match(render(ExamSimulator, {
    config: {
      mode: 'mock', label: mock.label, timeLimitSeconds: 5700,
      passageIds: mock.passages.map(({ id }) => id),
    },
    onExit: noop, onComplete: noop,
  }), /^<div class="exam-pearson\s/);
  assert.match(render(LnatMockEssay, { paper: mock.essay, onComplete: noop }), /^<div class="exam-pearson\s/);
});

test('homepage pricing buttons open the paywall without passing the click event as a reason', async () => {
  const { LandingView } = await vite.ssrLoadModule('/src/components/LandingView.tsx');
  const calls = [];
  const click = { type: 'click', nativeEvent: {} };
  const noop = () => {};

  function findButton(node, label) {
    if (Array.isArray(node)) {
      for (const child of node) {
        const button = findButton(child, label);
        if (button) return button;
      }
    } else if (node?.props) {
      if (node.type === 'button' && node.props.children === label) return node;
      return findButton(node.props.children, label);
    }
  }

  for (const isPro of [false, true]) {
    let landing;
    function CaptureLanding() {
      landing = LandingView({
        user: null,
        isPro,
        onSelectTest: noop,
        onOpenPricing: (...args) => calls.push(args),
        onOpenAccount: noop,
        onOpenLegal: noop,
      });
      return null;
    }
    renderToStaticMarkup(createElement(CaptureLanding));
    for (const label of ['Choose a test pass', isPro ? 'Manage pass' : 'Unlock all 6 tests — £39']) {
      const button = findButton(landing, label);
      assert.ok(button, label);
      button.props.onClick(click);
    }
  }

  assert.deepEqual(calls, [[], [], [], []]);
});

test('each full LNAT mock has 12 passages, 42 questions and a separate three-prompt essay paper', () => {
  assert.equal(passages.LNAT_MOCKS.length, 2);
  const essayPaperIds = new Set();
  for (const paper of passages.LNAT_MOCKS) {
    assert.equal(paper.passages.length, 12);
    assert.equal(paper.passages.flatMap(({ questions }) => questions).length, 42);
    assert.ok(paper.passages.every(({ questions }) => questions.length === 3 || questions.length === 4));
    assert.equal(paper.essay.prompts.length, 3);
    assert.ok(essays.ESSAY_SETS.find(({ id }) => id === paper.essay.id));
    essayPaperIds.add(paper.essay.id);
  }
  assert.equal(essayPaperIds.size, passages.LNAT_MOCKS.length);
});

test('Close Reading has four explained options per question and covers all five skills', () => {
  const { passages: newPassages } = passages.LNAT_MOCKS.find(({ id }) => id === 'close-reading');
  const questions = newPassages.flatMap((passage) => passage.questions);
  assert.equal(new Set(questions.map(({ skill }) => skill)).size, 5);
  for (const passage of newPassages) {
    for (const question of passage.questions) {
      assert.equal(question.passageId, passage.id);
      assert.ok(passage.paragraphs[question.paragraphRef - 1]);
      assert.deepEqual(question.options.map(({ letter }) => letter), ['A', 'B', 'C', 'D']);
      assert.ok(question.options.some(({ letter }) => letter === question.correctLetter));
      assert.ok(question.rationale && question.options.every(({ explanation }) => explanation.trim()));
    }
  }
});

test('new mock material is addressable in the LNAT passage bank and essay studio without reused IDs', () => {
  const promptIds = essays.ESSAY_SETS.flatMap(({ prompts }) => prompts.map(({ id }) => id));
  const questionIds = passages.ALL_QUESTIONS.map(({ id }) => id);
  const passageIds = passages.PASSAGES.map(({ id }) => id);
  assert.equal(new Set(promptIds).size, promptIds.length);
  assert.equal(new Set(questionIds).size, questionIds.length);
  assert.equal(new Set(passageIds).size, passageIds.length);
  for (const { essay, passages: mockPassages } of passages.LNAT_MOCKS) {
    assert.ok(mockPassages.every(({ id }) => passageIds.includes(id)));
    assert.ok(essay.prompts.every(({ id, planningHints, counterArguments, modelOutline }) =>
      promptIds.includes(id) && planningHints.length && counterArguments.length && modelOutline.thesis
    ));
  }
});

test('saved LNAT review preserves the exact ordered questions including blanks', () => {
  const { ALL_QUESTIONS, getLnatAttemptQuestions } = passages;
  const [first, , , filtered] = ALL_QUESTIONS;
  assert.equal(filtered.practiceLevel, 5);
  const attempt = { label: 'Passage · Level 5', answers: {}, total: 1, question_ids: [filtered.id] };
  assert.deepEqual(getLnatAttemptQuestions(attempt), [filtered]);
  assert.deepEqual(getLnatAttemptQuestions({
    ...attempt, answers: { [first.id]: 'A' }, total: 2, question_ids: [filtered.id, first.id],
  }), [filtered, first]);
  assert.deepEqual(getLnatAttemptQuestions({ label: 'Legacy drill', answers: {}, total: 1 }), [first]);
});

const historyCases = [
  ['essays', 'fetchEssays', 'saveEssay', { id: 'same-essay-id', prompt_id: 'practice', essay_text: 'Private draft' }],
  ['attempts', 'fetchAttempts', 'saveAttempt', { id: 'same-attempt-id', label: 'Private drill', mode: 'drill', correct: 0, total: 1, answers: { q1: 'A' }, question_ids: ['q1'] }],
];

test('progress export contains only the current account’s LNAT history', async (t) => {
  const { exportAllProgressJson } = await vite.ssrLoadModule('/src/lib/account.ts');
  const entries = new Map([
    ['ratio_lnat_essays_v2:user:alice', 'alice draft'],
    ['ratio_lnat_attempts_v2:user:alice', 'alice drill'],
    ['ratio_lnat_essays_v2:user:bob', 'bob draft'],
    ['ratio_lnat_attempts_v2:user:alice-extra', 'other drill'],
    ['ratio_lnat_attempts_v2:browser', 'guest drill'],
    ['ratio_lnat_essays_v1', 'legacy draft'],
    ['ratio_tara_essays_v1', 'other track'],
  ]);
  const stub = (key, value) => {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  };
  stub('localStorage', {
    length: entries.size,
    getItem: (key) => entries.get(key),
    key: (index) => [...entries.keys()][index],
  });
  stub('document', { createElement: () => ({ click() {} }) });
  let blob;
  t.mock.method(URL, 'createObjectURL', (value) => { blob = value; return 'blob:test'; });
  exportAllProgressJson('alice');
  assert.deepEqual(JSON.parse(await blob.text()).data, {
    'ratio_lnat_essays_v2:user:alice': 'alice draft',
    'ratio_lnat_attempts_v2:user:alice': 'alice drill',
    'ratio_tara_essays_v1': 'other track',
  });
});

test('signed-out LNAT history is browser-local and excludes old shared caches', async (t) => {
  const api = await vite.ssrLoadModule('/src/lib/api.ts');
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else delete globalThis.window;
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage);
    else delete globalThis.localStorage;
  });
  const firstBrowser = new Map();
  const secondBrowser = new Map();
  let browser = firstBrowser;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { hostname: 'localhost' } } });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => browser.get(key), setItem: (key, value) => browser.set(key, value) },
  });
  const network = t.mock.method(globalThis, 'fetch', async () => Response.json([{ id: 'legacy-server-record' }]));

  for (const [kind, read, save, record] of historyCases) {
    browser = firstBrowser;
    const entry = { ...record, created_at: new Date().toISOString() };
    firstBrowser.set(`ratio_lnat_${kind}_v1`, JSON.stringify([entry]));
    secondBrowser.set(`ratio_lnat_${kind}_v1`, JSON.stringify([entry]));
    assert.deepEqual(await api[read](null), []);
    await api[save](entry, null);
    assert.deepEqual(await api[read](null), [entry]);
    browser = secondBrowser;
    assert.deepEqual(await api[read](null), []);
  }
  assert.equal(network.mock.callCount(), 0);

  for (const [, read, save, record] of historyCases) {
    browser = firstBrowser;
    const entry = { ...record, created_at: new Date().toISOString() };
    await api[save](entry, 'owner-a');
    assert.deepEqual(await api[read]('owner-a'), [entry]);
    assert.deepEqual(await api[read]('owner-b'), []);
  }
});

test('GitHub Pages sign-in restores history for the same normalized email only', async (t) => {
  const account = await vite.ssrLoadModule('/src/lib/account.ts');
  const api = await vite.ssrLoadModule('/src/lib/api.ts');
  const entries = new Map();
  for (const [key, value] of Object.entries({
    window: { location: { hostname: 'ratio.github.io' } },
    localStorage: {
      getItem: (key) => entries.get(key),
      setItem: (key, value) => entries.set(key, value),
      removeItem: (key) => entries.delete(key),
    },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  t.mock.method(globalThis, 'fetch', async () => new Response('Not found', { status: 404 }));
  const now = t.mock.method(Date, 'now', () => 1000);
  const { user: first } = await account.registerAccount('Alice', 'Alice@Example.test', 'test-password');
  for (const [, , save, record] of historyCases) await api[save](record, first.id);
  await account.logoutAccount();
  assert.equal(account.getLocalUser(), null);
  now.mock.mockImplementation(() => 2000);
  const rejectedLogin = await account.loginAccount('alice@example.test', 'wrong-password');
  const sessionAfterRejection = account.getLocalUser();
  await account.logoutAccount();
  const duplicate = await account.registerAccount('Someone else', ' ALICE@example.test ', 'wrong-password');
  await account.logoutAccount();
  const exposed = [];
  for (const result of [rejectedLogin, duplicate]) {
    if (!result.user) continue;
    for (const [, read] of historyCases) exposed.push(...await api[read](result.user.id));
  }
  assert.deepEqual(exposed, [], 'wrong-password login or duplicate registration cannot open saved history');
  assert.equal(sessionAfterRejection, null);
  assert.equal(rejectedLogin.user, undefined);
  assert.equal(duplicate.user, undefined);
  assert.ok(rejectedLogin.error);
  assert.ok(duplicate.error);
  const { user: second } = await account.loginAccount(' alice@example.test ', 'test-password');
  for (const [, read, , record] of historyCases) assert.deepEqual(await api[read](second.id), [record]);
  assert.equal(second.id, first.id);
  await account.logoutAccount();
  const missing = await account.loginAccount('bob@example.test', 'test-password');
  assert.ok(missing.error);
  await account.registerAccount('Bob', 'bob@example.test', 'test-password');
  await account.logoutAccount();
  const { user: other } = await account.loginAccount('bob@example.test', 'test-password');
  for (const [, read] of historyCases) assert.deepEqual(await api[read](other.id), []);
  const aliceCredentials = JSON.parse(entries.get(first.id));
  const bobCredentials = JSON.parse(entries.get(other.id));
  assert.equal(Buffer.from(aliceCredentials.salt, 'base64').length, 16);
  assert.equal(Buffer.from(aliceCredentials.hash, 'base64').length, 32);
  assert.notEqual(aliceCredentials.salt, bobCredentials.salt);
  assert.notEqual(aliceCredentials.hash, bobCredentials.hash);
  assert.ok(!entries.get(first.id).includes('test-password'));

  const legacy = { ...first, id: 'local-3000', email: 'legacy@example.test' };
  account.setLocalUser(legacy);
  for (const [, , save, record] of historyCases) await api[save](record, legacy.id);
  await account.logoutAccount();
  const { user: restored } = await account.loginAccount(legacy.email, 'test-password');
  assert.equal(restored.id, legacy.id);
  for (const [, read, , record] of historyCases) assert.deepEqual(await api[read](restored.id), [record]);
  await account.logoutAccount();
  assert.ok((await account.loginAccount(legacy.email, 'wrong-password')).error);

  const signedOutLegacyId = 'ratio-local-account:earlier%40example.test';
  for (const [, , save, record] of historyCases) await api[save](record, signedOutLegacyId);
  assert.ok((await account.registerAccount('Earlier', 'earlier@example.test', 'test-password')).error);
  const { user: upgraded } = await account.loginAccount('earlier@example.test', 'test-password');
  assert.equal(upgraded.id, signedOutLegacyId);
  for (const [, read, , record] of historyCases) assert.deepEqual(await api[read](upgraded.id), [record]);
  await account.logoutAccount();
  assert.ok((await account.loginAccount(upgraded.email, 'wrong-password')).error);
});

test('an active essay draft resets when leaving an account, not when a guest signs in', async () => {
  const { isLeavingAccount } = await vite.ssrLoadModule('/src/lib/account.ts');
  const alice = { id: 'alice' };
  const bob = { id: 'bob' };
  assert.equal(isLeavingAccount(undefined, alice), false);
  assert.equal(isLeavingAccount(null, alice), false);
  assert.equal(isLeavingAccount(alice, { ...alice }), false);
  assert.equal(isLeavingAccount(alice, null), true);
  assert.equal(isLeavingAccount(alice, bob), true);
});

test('Express restricts LNAT reads and writes to the session account and ignores unowned legacy records', { timeout: 10000 }, async () => {
  const folder = await mkdtemp(join(tmpdir(), 'ratio-history-test-'));
  const listener = createPortServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  const server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, DATA_DIR: folder, PORT: String(port), SESSION_SECRET: 'local-history-test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const abort = AbortSignal.timeout(5000);
    const started = await Promise.race([
      once(server.stdout, 'data', { signal: abort }).then(() => true),
      once(server, 'exit', { signal: abort }).then(() => false),
    ]);
    assert.ok(started, 'test app started');
    const db = new DatabaseSync(join(folder, 'ratio.db'));
    try {
      db.exec(`
        INSERT INTO section_a_attempts VALUES ('legacy-attempt', 'drill', '', 0, 1, 0, 1, '{}', '{}', '2000-01-01');
        INSERT INTO section_b_essays VALUES ('legacy-essay', 'prompt', '', '', '', 'Legacy draft', 2, 1, '{}', '2000-01-01');
      `);
    } finally {
      db.close();
    }

    const call = (path, { cookie, owner, data } = {}) => fetch(`http://127.0.0.1:${port}/api/${path}`, {
      method: data ? 'POST' : 'GET',
      headers: {
        ...(data && { 'Content-Type': 'application/json' }),
        ...(cookie && { Cookie: cookie }),
        ...(owner && { 'X-Ratio-History-Owner': owner }),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const register = async (name) => {
      const response = await call('auth/register', { data: { name, email: `${name}@example.test`, password: 'test-password' } });
      assert.equal(response.status, 201);
      const { user } = await response.json();
      return { cookie: response.headers.get('set-cookie').split(';')[0], owner: user.id };
    };
    const alice = await register('alice');
    const bob = await register('bob');

    for (const [kind, , , record] of historyCases) {
      assert.equal((await call(kind)).status, 401);
      assert.equal((await call(kind, { data: record })).status, 401);
      assert.deepEqual(await (await call(kind, alice)).json(), []);
      assert.equal((await call(kind, { ...alice, data: record })).status, 201);
      assert.deepEqual(await (await call(kind, bob)).json(), []);
      assert.equal((await call(kind, { ...bob, owner: alice.owner })).status, 403);
      assert.equal((await call(kind, { ...bob, owner: alice.owner, data: record })).status, 403);
      assert.equal((await call(kind, { ...bob, data: { ...record, essay_text: 'Other draft', answers: { q1: 'B' } } })).status, 201);
      const response = await call(kind, alice);
      assert.equal(response.headers.get('X-Ratio-History-Owner'), alice.owner);
      assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
      const [saved] = await response.json();
      for (const [key, value] of Object.entries(record)) assert.deepEqual(saved[key], value);
      assert.equal((await call(kind)).status, 401);
    }
  } finally {
    if (server.exitCode === null) {
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    }
    await rm(folder, { recursive: true, force: true });
  }
});

test('Express persists a private, installation-specific session secret when none is configured', { timeout: 10000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ratio-session-secret-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const start = async (folder) => {
    const listener = createPortServer().listen(0, '127.0.0.1');
    await once(listener, 'listening');
    const { port } = listener.address();
    await new Promise((resolve) => listener.close(resolve));
    const server = spawn(process.execPath, ['server/index.mjs'], {
      env: { ...process.env, DATA_DIR: folder, PORT: String(port), SESSION_SECRET: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const stop = async () => {
      if (server.exitCode !== null || server.signalCode !== null) return;
      const exited = once(server, 'exit');
      server.kill();
      await exited;
    };
    t.after(stop);
    const signal = AbortSignal.timeout(5000);
    const started = await Promise.race([
      once(server.stdout, 'data', { signal }).then(() => true),
      once(server, 'exit', { signal }).then(() => false),
    ]);
    assert.ok(started, 'test app started without a configured secret');
    return { url: `http://127.0.0.1:${port}/api`, stop };
  };
  const folder = join(root, 'first');
  const first = await start(folder);
  const secretPath = join(folder, 'session-secret');
  const firstSecret = await readFile(secretPath, 'utf8');
  assert.ok(/^[0-9a-f]{64}$/.test(firstSecret), 'generated secret has the expected format');
  assert.equal((await stat(secretPath)).mode & 0o777, 0o600);
  const registered = await fetch(`${first.url}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Alice', email: 'alice@example.test', password: 'test-password' }),
  });
  assert.equal(registered.status, 201);
  const cookie = registered.headers.get('set-cookie').split(';')[0];
  await first.stop();

  const restarted = await start(folder);
  assert.ok(await readFile(secretPath, 'utf8') === firstSecret, 'the secret survives restart');
  assert.equal((await fetch(`${restarted.url}/essays`, { headers: { Cookie: cookie } })).status, 200);
  const other = join(root, 'second');
  await start(other);
  assert.ok(await readFile(join(other, 'session-secret'), 'utf8') !== firstSecret, 'a separate installation generates its own secret');
});
