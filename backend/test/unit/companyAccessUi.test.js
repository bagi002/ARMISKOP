import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GM_COMPANY_SECTION_KEYS,
  PLAY_COMPANY_SECTION_KEYS,
  resolveCompaniesBrowseMode,
  resolveCompanySectionKeys
} from '../../../frontend/src/utils/companyAccessUi.js';

// REQ-SW-603: SP/MP kompanije samo za pregled; GM zadrzava puni workspace.

test('igrac vidi samo Pregled i Proizvode, bez agenta i uredivanja', () => {
  assert.deepEqual(resolveCompanySectionKeys(false), ['overview', 'products']);
  assert.deepEqual(PLAY_COMPANY_SECTION_KEYS, ['overview', 'products']);
  assert.ok(!resolveCompanySectionKeys(false).includes('agent'));
  assert.ok(!resolveCompanySectionKeys(false).includes('edit'));
  assert.equal(resolveCompaniesBrowseMode(false), 'browse');
});

test('GM zadrzava sve sekcije workspace-a ukljucujuci Agent i Uredi', () => {
  assert.deepEqual(resolveCompanySectionKeys(true), [...GM_COMPANY_SECTION_KEYS]);
  assert.ok(GM_COMPANY_SECTION_KEYS.includes('agent'));
  assert.ok(GM_COMPANY_SECTION_KEYS.includes('edit'));
  assert.ok(GM_COMPANY_SECTION_KEYS.includes('finance'));
  assert.equal(resolveCompaniesBrowseMode(true), 'workspace');
});
