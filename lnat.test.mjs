import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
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
