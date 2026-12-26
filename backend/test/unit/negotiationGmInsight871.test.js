import assert from 'node:assert/strict';
import test from 'node:test';
import { viewerOf } from '../../src/controllers/companyControllerShared.js';
import {
  canViewNegotiationInternal,
  sanitizeNegotiationForViewer,
  sanitizeNegotiationsForViewer
} from '../../src/services/companies/negotiationVisibility.js';

const sampleNegotiation = () => ({
  id: 42,
  status: 'offered',
  variants: [
    {
      id: 'stock_now',
      label: 'Odmah sa stanja',
      totalValue: 56583,
      internal: { ev: 56583, marginRate: 0.122, acceptance: 0.8 }
    },
    {
      id: 'standard',
      label: 'Standardno',
      totalValue: 61000
    }
  ]
});

test('GM uvid vidi samo GM partija bez sjedišta ili GM sjedište (#871)', () => {
  assert.equal(canViewNegotiationInternal(undefined), true);
  assert.equal(canViewNegotiationInternal({ id: 1, isGm: true }), true);
  assert.equal(canViewNegotiationInternal({ id: 2, isGm: false }), false);
  assert.equal(canViewNegotiationInternal({ id: 3 }), false);
  assert.equal(canViewNegotiationInternal(null), false);
});

test('viewerOf prepoznaje GM mod, sjedište igrača i prazan identitet (#871)', () => {
  assert.deepEqual(viewerOf({}), { player: undefined });
  assert.deepEqual(viewerOf({ multiplayer: { player: null } }), { player: null });
  const player = { id: 7, isGm: false };
  assert.deepEqual(viewerOf({ multiplayer: { player } }), { player });
});

test('sanitizeNegotiationForViewer uklanja internal igraču bez izmjene izvornog zapisa (#871)', () => {
  const original = sampleNegotiation();
  const forPlayer = sanitizeNegotiationForViewer(original, { id: 2, isGm: false });
  assert.equal(Object.hasOwn(forPlayer.variants[0], 'internal'), false);
  assert.equal(forPlayer.variants[0].totalValue, 56583);
  assert.equal(forPlayer.variants[1].id, 'standard');
  assert.deepEqual(original.variants[0].internal, { ev: 56583, marginRate: 0.122, acceptance: 0.8 });

  const forMissingSeat = sanitizeNegotiationForViewer(original, null);
  assert.equal(Object.hasOwn(forMissingSeat.variants[0], 'internal'), false);

  const forGmSeat = sanitizeNegotiationForViewer(original, { id: 1, isGm: true });
  assert.deepEqual(forGmSeat.variants[0].internal, original.variants[0].internal);

  const forGmMode = sanitizeNegotiationForViewer(original, undefined);
  assert.deepEqual(forGmMode.variants[0].internal, original.variants[0].internal);

  const listForPlayer = sanitizeNegotiationsForViewer([original], { id: 2, isGm: false });
  assert.equal(Object.hasOwn(listForPlayer[0].variants[0], 'internal'), false);
});
