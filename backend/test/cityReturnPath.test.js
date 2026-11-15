import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCitiesReturnPath, resolveStateReturnPath, withReturnPath } from '../../frontend/src/utils/cityReturnPath.js';

// Povratak sa grada na karticu Gradovi sa istim filterima (REQ-SW-511).
test('grad otvoren sa kartice Gradovi nosi povratnu adresu sa filterima', () => {
  const returnTo = buildCitiesReturnPath('/simulations/29/states/147', new URLSearchParams('tab=cities&filter=unemployment&sort=income&q=bu&city=5'));
  assert.equal(returnTo, '/simulations/29/states/147?tab=cities&filter=unemployment&sort=income&q=bu');
  const href = withReturnPath('/simulations/29/cities/9?payer=confederation', returnTo);
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('payer'), 'confederation');
  assert.equal(params.get('from'), returnTo);
  assert.equal(withReturnPath('/simulations/29/cities/9', null), '/simulations/29/cities/9');
});

test('povratak vazi samo za drzavu sa koje je grad otvoren i istice grad', () => {
  const searchParams = new URLSearchParams({ from: '/simulations/29/states/147?tab=cities&filter=unemployment&view=cards' });
  assert.equal(resolveStateReturnPath(searchParams, 29, 147, 9), '/simulations/29/states/147?tab=cities&filter=unemployment&view=cards&city=9');
  assert.equal(resolveStateReturnPath(searchParams, 29, 200, 9), null);
  assert.equal(resolveStateReturnPath(new URLSearchParams({ from: 'https://evil.example/simulations/29/states/147?' }), 29, 147, 9), null);
  assert.equal(resolveStateReturnPath(new URLSearchParams(), 29, 147, 9), null);
});
