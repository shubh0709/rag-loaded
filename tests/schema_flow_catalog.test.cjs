const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = { window: {} };
for (const asset of ['schema-notes.js', 'schema-flows.js']) {
  const source = fs.readFileSync(path.join(__dirname, '../app/static/js', asset), 'utf8');
  vm.runInNewContext(source, sandbox, { filename: asset });
}

const { schemaNotes, schemaFlows } = sandbox.window;

test('the guided flow catalog has deep explanations and references real schema fields', () => {
  assert.ok(schemaFlows.length >= 40);
  assert.equal(new Set(schemaFlows.map(flow => flow.id)).size, schemaFlows.length);
  for (const flow of schemaFlows) {
    assert.ok(flow.steps.length, `${flow.title}: no steps`);
    for (const part of ['trigger', 'process', 'outcome', 'boundaries']) {
      assert.ok(typeof flow.story?.[part] === 'string' && flow.story[part].trim(), `${flow.title}: missing story.${part}`);
    }
    assert.ok(Object.values(flow.story).join(' ').length >= 350, `${flow.title}: flow story is too brief`);
    for (const step of flow.steps) {
      assert.ok(schemaNotes[step.table], `${flow.title}: unknown table ${step.table}`);
      assert.ok(typeof step.explanation === 'string' && step.explanation.trim(), `${flow.title}: missing step explanation`);
      assert.ok(step.explanation.length >= 100, `${flow.title}: ${step.table} explanation is too brief`);
      for (const field of [...Object.keys(step.reads), ...Object.keys(step.writes)]) {
        assert.ok(schemaNotes[step.table].fields[field], `${flow.title}: unknown field ${step.table}.${field}`);
      }
      for (const [field, values] of Object.entries(step.writes)) {
        assert.ok(Array.isArray(values) && values.length === 2, `${flow.title}: ${field} needs before and after values`);
      }
    }
  }
});
