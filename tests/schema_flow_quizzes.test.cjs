const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = { window: {} };
for (const asset of ['schema-flows.js', 'schema-flow-quizzes-a.js', 'schema-flow-quizzes-b.js', 'schema-flow-quizzes-b-overrides.js', 'schema-flow-quizzes-c.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/static/js', asset), 'utf8'), sandbox, { filename: asset });
}

test('all flows have ten contextual basic, medium, and hard MCQs', () => {
  const flows = sandbox.window.schemaFlows;
  const quizzes = sandbox.window.schemaFlowQuizzes;
  assert.equal(Object.keys(quizzes).length, flows.length);
  for (const flow of flows) {
    const quiz = quizzes[flow.id];
    assert.ok(quiz, `${flow.id}: missing quiz`);
    const prompts = new Set();
    for (const level of ['basic', 'medium', 'hard']) {
      assert.equal(quiz[level]?.length, 10, `${flow.id}: ${level} needs ten questions`);
      const authoredPositions = new Set();
      const optionSets = new Set();
      for (const question of quiz[level]) {
        assert.ok(typeof question.prompt === 'string' && question.prompt.trim().length >= 20, `${flow.id}: weak question prompt`);
        const normalizedPrompt = question.prompt.trim().toLowerCase();
        assert.ok(!prompts.has(normalizedPrompt), `${flow.id}: repeated question`);
        prompts.add(normalizedPrompt);
        assert.equal(question.options?.length, 4, `${flow.id}: question needs four options`);
        const normalizedOptions = question.options.map(option => option.trim().toLowerCase());
        assert.equal(new Set(normalizedOptions).size, 4, `${flow.id}: repeated option`);
        const optionSet = [...normalizedOptions].sort().join('\u0000');
        assert.ok(!optionSets.has(optionSet), `${flow.id}: repeated answer choices in ${level}`);
        optionSets.add(optionSet);
        const optionWords = question.options.map(option => option.trim().split(/\s+/).length);
        for (const option of question.options) {
          assert.ok(option.trim().split(/\s+/).length >= 10, `${flow.id}: option needs scenario context: ${option}`);
          assert.ok(!/^(all|none) of (the )?above/i.test(option), `${flow.id}: all/none option`);
        }
        assert.ok(Math.max(...optionWords) <= Math.min(...optionWords) * 1.8, `${flow.id}: options differ too much in length`);
        assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 4, `${flow.id}: invalid answer`);
        authoredPositions.add(question.answer);
        assert.ok(typeof question.explanation === 'string' && question.explanation.trim().length >= 35, `${flow.id}: explanation too short`);
      }
      assert.ok(authoredPositions.size >= 2, `${flow.id}: answer always in the same source position`);
    }
  }
});
