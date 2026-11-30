import assert from 'node:assert/strict';
import test from 'node:test';
import { loadDesmos } from './src/lib/desmos.ts';

test('Desmos is lazy, shares an in-flight request and can retry after failure', async (t) => {
  const scripts = [];
  t.mock.method(globalThis, 'setTimeout', () => 1);
  t.mock.method(globalThis, 'clearTimeout', () => {});
  globalThis.window = globalThis;
  globalThis.document = {
    createElement: () => ({ remove() { this.removed = true; } }),
    head: { append: (script) => scripts.push(script) },
  };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.Desmos;
  });

  await assert.rejects(loadDesmos(undefined), /not configured/);
  assert.equal(scripts.length, 0);
  const rejected = loadDesmos('test key');
  assert.equal(loadDesmos('test key'), rejected);
  assert.equal(scripts.length, 1);
  const request = new URL(scripts[0].src);
  assert.equal(request.origin, 'https://www.desmos.com');
  assert.equal(request.pathname, '/api/v1.11/calculator.js');
  assert.equal(request.searchParams.get('apiKey'), 'test key');
  scripts[0].onerror();
  await assert.rejects(rejected, /could not be loaded/);
  assert.equal(scripts[0].removed, true);

  const retry = loadDesmos('test key');
  assert.equal(scripts.length, 2);
  globalThis.Desmos = { GraphingCalculator() {} };
  scripts[1].onload();
  assert.equal(await retry, globalThis.Desmos);
  assert.equal(await loadDesmos('test key'), globalThis.Desmos);
  assert.equal(scripts.length, 2);
});
