import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCitiesReturnPath, resolveDirectoryReturnPath, resolvePeopleReturnPath, resolveStateReturnPath, withReturnPath } from '../../../frontend/src/utils/cityReturnPath.js';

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

test('povratak u Atlas čuva upit i prihvata samo registar iste partije', () => {
  const path = '/simulations/29/cities?q=Sarajevo&state=4&mine=1&order=name%3Aasc';
  const params = new URLSearchParams({ from: path });
  assert.equal(resolveDirectoryReturnPath(params, 29, 'cities'), path);
  assert.equal(resolveDirectoryReturnPath(params, 30, 'cities'), null);
  assert.equal(resolveDirectoryReturnPath(params, 29, 'states'), null);
  assert.equal(resolveDirectoryReturnPath(new URLSearchParams({ from: '/simulations/29/cities/7?q=x' }), 29, 'cities'), null);
});

test('grad za univerzitet vraća na Narod iste države i zadržava izbor', () => {
  const path = '/simulations/29/states/147?tab=people&universityCity=9';
  const params = new URLSearchParams({ from: path });
  assert.equal(resolvePeopleReturnPath(params, 29, 147), path);
  assert.equal(resolvePeopleReturnPath(params, 29, 200), null);
  assert.equal(resolveStateReturnPath(params, 29, 147, 9), null);
});
