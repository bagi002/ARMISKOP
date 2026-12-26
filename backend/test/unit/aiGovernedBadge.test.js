import assert from 'node:assert/strict';
import test from 'node:test';
import { GOVERNMENT_POSTS, isFullyAiGoverned, listMandateOptions } from '../../../shared/government/index.js';

test('isFullyAiGoverned: sve opcije premijera i ministara (REQ-SW-543)', () => {
  const full = Object.fromEntries(
    GOVERNMENT_POSTS.map((post) => [post, listMandateOptions(post).length])
  );
  assert.equal(isFullyAiGoverned(full), true);

  const missingPremier = { ...full, premier: 0 };
  assert.equal(isFullyAiGoverned(missingPremier), false);

  const partialDefense = { ...full, defense: Math.max(0, full.defense - 1) };
  assert.equal(isFullyAiGoverned(partialDefense), false);

  assert.equal(isFullyAiGoverned({}), false);
});
