import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let difficulty;

before(async () => {
  vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, watch: null },
  });
  difficulty = await vite.ssrLoadModule('/src/lib/practiceDifficulty.ts');
});

after(async () => vite?.close());

test('all five exam banks have questions at each exact level', async () => {
  const { ALL_QUESTIONS } = await vite.ssrLoadModule('/src/data/passages.ts');
  const { UCAT_BANK } = await vite.ssrLoadModule('/src/data/packs/ucat-practice/ucatExtras.ts');
  const { TARA_ALL_DRILL_QUESTIONS } = await vite.ssrLoadModule('/src/components/TaraPracticeSuite.tsx');
  const { TMUA_DRILL_PACK } = await vite.ssrLoadModule('/src/data/packs/tmua-practice/index.ts');
  const { bankQuestions } = await vite.ssrLoadModule('/src/data/packs/tmua-practice/tmua_practice.mjs');
  const { default: satBank } = await vite.ssrLoadModule('/src/data/packs/sat-suite/sat-question-bank.json');
  const { PRACTICE_LEVELS, matchesPracticeDifficulty, satPracticeLevel } = difficulty;

  const bankLevels = {
    LNAT: ALL_QUESTIONS.map((question) => question.practiceLevel),
    UCAT: UCAT_BANK.questions.map((question) => question.difficulty),
    TARA: TARA_ALL_DRILL_QUESTIONS.map((question) => question.difficulty),
    SAT: satBank.drills.flatMap((drill) => drill.questions.map(satPracticeLevel)),
    TMUA: bankQuestions(TMUA_DRILL_PACK).map((question) => question.difficulty),
  };

  for (const [exam, ratings] of Object.entries(bankLevels)) {
    const counts = PRACTICE_LEVELS.map((filter) => ratings.filter((level) =>
      matchesPracticeDifficulty(level, filter),
    ).length);
    assert.ok(counts.every((count) => count > 0), `${exam} should have practice at every level: ${counts}`);
    assert.equal(counts.reduce((sum, count) => sum + count, 0), ratings.length, exam);
    assert.equal(ratings.filter((level) => matchesPracticeDifficulty(level, 'all')).length, ratings.length, exam);
  }
});

test('SAT editorial bands refine the original difficulty without guessing extremes for legacy items', () => {
  const { satPracticeLevel } = difficulty;
  assert.deepEqual(
    ['easy', 'medium', 'hard'].map((difficulty) => satPracticeLevel({ difficulty })),
    [2, 3, 4],
  );
  assert.deepEqual(
    ['easy', 'easy', 'medium', 'medium', 'medium', 'hard', 'hard'].map((difficulty, index) =>
      satPracticeLevel({ difficulty, practiceBand: index + 1 }),
    ),
    [1, 2, 3, 3, 3, 4, 5],
  );
});

test('difficulty picker exposes all levels and exactly one pressed button', async () => {
  const { PracticeDifficultyPicker } = await vite.ssrLoadModule('/src/components/PracticeDifficultyPicker.tsx');
  for (const value of ['all', 5]) {
    const html = renderToStaticMarkup(createElement(PracticeDifficultyPicker, { value, onChange() {} }));
    for (const label of ['All levels', ...difficulty.PRACTICE_LEVELS.map((level) => `Level ${level}`)]) {
      assert.ok(html.includes(`aria-label="${label}"`));
    }
    assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
    const selected = value === 'all' ? 'All levels' : `Level ${value}`;
    assert.ok(html.includes(`aria-label="${selected}" aria-pressed="true"`));
  }
});

test('reselecting the active level does not reset the current question', async () => {
  const { PracticeDifficultyPicker } = await vite.ssrLoadModule('/src/components/PracticeDifficultyPicker.tsx');
  const changes = [];
  const picker = PracticeDifficultyPicker({ value: 5, onChange: (level) => changes.push(level) });
  const buttons = picker.props.children[1].props.children;
  buttons.find((button) => button.props['aria-label'] === 'Level 5').props.onClick();
  assert.deepEqual(changes, []);
  buttons.find((button) => button.props['aria-label'] === 'Level 4').props.onClick();
  assert.deepEqual(changes, [4]);
});

test('TMUA adaptive prioritization does not widen a requested difficulty', async () => {
  const { TMUA_DRILL_PACK } = await vite.ssrLoadModule('/src/data/packs/tmua-practice/index.ts');
  const { selectQuestions, readHistory } = await vite.ssrLoadModule('/src/data/packs/tmua-practice/tmua_practice.mjs');
  for (const level of difficulty.PRACTICE_LEVELS) {
    const questions = selectQuestions(TMUA_DRILL_PACK, readHistory(null), {
      count: 20, difficulty: level, adaptive: true,
    });
    assert.ok(questions.length > 0);
    assert.ok(questions.every((question) => question.difficulty === level));
  }
});
