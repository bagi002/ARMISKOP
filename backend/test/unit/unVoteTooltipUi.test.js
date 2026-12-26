import test from 'node:test';
import assert from 'node:assert/strict';
import { formatVoteTooltip, listVoters } from '../../../frontend/src/utils/unVoteTooltipUi.js';

// REQ-SW-551: hover lista ko je glasao ZA / PROTIV.
const votes = [
  { voterStateId: 1, voterStateName: 'Srbija', vote: 'yes' },
  { voterStateId: 2, voterStateName: 'Hrvatska', vote: 'no' },
  { voterStateId: 3, voterStateName: 'BiH', vote: 'yes' }
];

test('formatVoteTooltip nabraja drzave po ZA i PROTIV', () => {
  const text = formatVoteTooltip(votes, { yesVotes: 2, noVotes: 1 });
  assert.match(text, /ZA \(2\): BiH, Srbija/);
  assert.match(text, /PROTIV \(1\): Hrvatska/);
  assert.deepEqual(listVoters(votes, 'yes'), ['BiH', 'Srbija']);
});
