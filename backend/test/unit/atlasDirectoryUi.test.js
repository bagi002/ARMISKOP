import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesDirectoryQuery, readDirectoryOrder, updateDirectoryOrder } from '../../../frontend/src/utils/atlasDirectoryUi.js';

test('pretraga registra prihvata duga imena, naziv konfederacije i prazna polja', () => {
  assert.equal(matchesDirectoryQuery('  ČLANICA ', 'Država sa veoma dugim punim nazivom', 'Članica Konfederacije'), true);
  assert.equal(matchesDirectoryQuery('članica', 'Kratko ime', null), false);
  assert.equal(matchesDirectoryQuery(' ', null), true);
});

test('sortiranje registra čuva filtere i prihvata samo dostupnu kolonu', () => {
  const columns = [{ key: 'name', sortable: true }, { key: 'badge' }];
  const params = new URLSearchParams('q=Grad&mine=1&order=name:asc');
  const active = readDirectoryOrder(params, columns);
  const updated = updateDirectoryOrder(params, active, 'name');
  assert.deepEqual(active, { key: 'name', direction: 'asc' });
  assert.deepEqual(readDirectoryOrder(updated, columns), { key: 'name', direction: 'desc' });
  assert.equal(updated.get('q'), 'Grad');
  assert.equal(updated.get('mine'), '1');
  assert.equal(readDirectoryOrder(new URLSearchParams('order=badge:asc'), columns), null);
});
