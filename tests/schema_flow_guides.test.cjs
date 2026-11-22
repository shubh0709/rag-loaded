const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sandbox = { window: {} };
for (const asset of ['schema-flows.js', 'schema-flow-guides-a.js', 'schema-flow-guides-b.js', 'schema-flow-guides-c.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/static/js', asset), 'utf8'), sandbox, { filename: asset });
}

const flows = sandbox.window.schemaFlows;
const guides = sandbox.window.schemaFlowGuides;
const words = value => value.trim().split(/\s+/).filter(Boolean).length;

test('every flow has at least 500 words and two valid diagrams', () => {
  assert.equal(Object.keys(guides).length, flows.length);
  for (const flow of flows) {
    const guide = guides[flow.id];
    assert.ok(guide, `${flow.id}: missing guide`);
    assert.ok(Array.isArray(guide.sections) && guide.sections.length >= 4, `${flow.id}: needs four sections`);
    const prose = guide.sections.flatMap(section => {
      assert.ok(section.heading && Array.isArray(section.paragraphs) && section.paragraphs.length, `${flow.id}: incomplete section`);
      return section.paragraphs;
    }).join(' ');
    assert.ok(words(prose) >= 500, `${flow.id}: ${words(prose)} words; minimum is 500`);
    assert.ok(Array.isArray(guide.diagrams) && guide.diagrams.length >= 2, `${flow.id}: needs two diagrams`);
    for (const diagram of guide.diagrams) {
      assert.ok(['sequence', 'data', 'decision'].includes(diagram.kind), `${flow.id}: invalid diagram kind`);
      assert.ok(diagram.title && diagram.caption, `${flow.id}: diagram needs a title and caption`);
      assert.ok(Array.isArray(diagram.nodes) && diagram.nodes.length >= 3, `${flow.id}: diagram needs at least three nodes`);
      const ids = new Set(diagram.nodes.map(node => node.id));
      assert.equal(ids.size, diagram.nodes.length, `${flow.id}: duplicate diagram node ID`);
      for (const node of diagram.nodes) assert.ok(node.label && node.detail, `${flow.id}: incomplete diagram node`);
      assert.ok(Array.isArray(diagram.edges) && diagram.edges.length >= 2, `${flow.id}: diagram needs at least two edges`);
      for (const edge of diagram.edges) {
        assert.ok(ids.has(edge.from) && ids.has(edge.to) && edge.label, `${flow.id}: invalid diagram edge`);
      }
    }
  }
});
