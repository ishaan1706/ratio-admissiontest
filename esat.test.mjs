import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let suite;

before(async () => {
  vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null },
  });
  suite = await vite.ssrLoadModule('/src/components/EsatPracticeSuite.tsx');
});

after(async () => vite?.close());

test('ESAT level choices partition every module into exact difficulty levels', () => {
  const { ALL_PRACTICE_QUESTIONS, ESAT_MODULES_META, filterEsatPractice } = suite;
  for (const { key } of ESAT_MODULES_META) {
    const allLevels = filterEsatPractice(key, 'All', 0);
    assert.deepEqual(allLevels, ALL_PRACTICE_QUESTIONS.filter((q) => q.moduleKey === key));
    const IDs = new Set();
    for (const level of [1, 2, 3, 4, 5]) {
      const questions = filterEsatPractice(key, 'All', level);
      assert.ok(questions.length > 0, `${key} has no level ${level} questions`);
      for (const { id, difficulty, moduleKey } of questions) {
        assert.equal(moduleKey, key);
        assert.equal(difficulty, level);
        assert.ok(!IDs.has(id), `${id} is shown at more than one level`);
        IDs.add(id);
      }
    }
    assert.deepEqual(IDs, new Set(allLevels.map(({ id }) => id)));
  }
});

test('ESAT custom sets combine topic and exact level, without falling back to other questions', () => {
  const { filterEsatPractice } = suite;
  const topic = filterEsatPractice('phys', 'All', 4)[0].topic;
  const matches = filterEsatPractice('phys', topic, 4);
  assert.deepEqual(matches, filterEsatPractice('phys', topic, 0).filter((q) => q.difficulty === 4));
  assert.ok(matches.length > 0);
  assert.deepEqual(filterEsatPractice('phys', 'nonexistent topic', 4), []);
});
