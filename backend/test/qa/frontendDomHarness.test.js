import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { React, assertSameNode, mount } from '../helpers/frontendDomHarness.js';

const FOLDER = new URL('./', import.meta.url);

test('poređenje elemenata pada sa kratkom porukom, bez ispisa React stabla', async () => {
  const view = await mount(React.createElement('form', null, 'Nacrt'));
  const form = view.container.querySelector('form');
  assertSameNode(form, form);
  assert.throws(() => assertSameNode(form, null, 'forma'), { message: 'forma: očekivan null, dobijen <form> "Nacrt"' });
  await view.unmount();
});

test('testovi nad lažnim DOM-om ne porede elemente kroz assert.equal', () => {
  const comparison = /assert\.(?:equal|notEqual|strictEqual|deepEqual)\([^;\n]*(?:activeElement|querySelector\([^)]*\)|findButton\([^)]*\)),/;
  const files = readdirSync(FOLDER).filter((name) => name.endsWith('.test.js') && name !== 'frontendDomHarness.test.js');
  const offenders = files.filter((name) => {
    const source = readFileSync(new URL(name, FOLDER), 'utf8');
    return /from '\.\.\/helpers\/(?:frontendDomHarness|browserHistoryHarness)\.js'/.test(source) && comparison.test(source);
  });
  assert.deepEqual(offenders, []);
});
