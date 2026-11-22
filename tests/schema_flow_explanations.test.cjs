const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = { window: {} };
for (const asset of ['schema-flows.js', 'schema-flow-explanations-a.js', 'schema-flow-explanations-b.js', 'schema-flow-explanations-c.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/static/js', asset), 'utf8'), sandbox, { filename: asset });
}

test('every full flow explanation has four substantive sections and at least 200 words', () => {
  const flows = sandbox.window.schemaFlows;
  const explanations = sandbox.window.schemaFlowExplanations;
  assert.equal(Object.keys(explanations).length, flows.length);
  for (const flow of flows) {
    const explanation = explanations[flow.id];
    assert.ok(explanation, `${flow.id}: missing expanded explanation`);
    const sections = ['whatItIs', 'whatItDoes', 'whatItDoesNot', 'howItPlaysOut'];
    for (const section of sections) {
      assert.ok(typeof explanation[section] === 'string' && explanation[section].trim(), `${flow.id}: missing ${section}`);
    }
    const words = sections.flatMap(section => explanation[section].trim().split(/\s+/)).length;
    assert.ok(words >= 200, `${flow.id}: ${words} words; minimum is 200`);
  }
});
