import assert from 'node:assert/strict';

const attribute = (tag, name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

// Svaka kartica ima svoj panel u istom prikazu, veza važi u oba smjera, a vidljiv je samo panel izabrane (REQ-SW-571).
function assertLinkedTabs(html) {
  const tags = html.match(/<[a-z][^>]*>/g) ?? [];
  const tabs = tags.filter((tag) => attribute(tag, 'role') === 'tab');
  const panels = tags.filter((tag) => attribute(tag, 'role') === 'tabpanel');
  assert.ok(tabs.length > 1, 'prikaz ima kartice');
  assert.equal(panels.length, tabs.length);
  for (const tab of tabs) {
    const panel = panels.find((entry) => attribute(entry, 'id') === attribute(tab, 'aria-controls'));
    assert.ok(panel, `kartica bez panela: ${tab}`);
    assert.equal(attribute(panel, 'aria-labelledby'), attribute(tab, 'id'));
    const isActive = attribute(tab, 'aria-selected') === 'true';
    assert.equal(/ hidden=/.test(panel), !isActive);
    assert.equal(attribute(tab, 'tabindex'), isActive ? '0' : '-1');
  }
  assert.equal(panels.filter((panel) => !/ hidden=/.test(panel)).length, 1);
}

export { assertLinkedTabs };
