import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDiplomaticRelation,
  buildDiplomaticStrengthTiles,
  isForeignDiplomaticView,
  resolveDiplomaticEyebrow,
  resolveStateEntryPath,
  resolveViewerFocusState
} from '../../../frontend/src/utils/diplomaticStateUi.js';

// REQ-SW-615: tudja drzava = diplomatski pregled, ne AccessDenied / GM dossier.

test('SP/MP otvara diplomatski pregled samo za tudju drzavu', () => {
  assert.equal(isForeignDiplomaticView({ usesSeats: true, ownsState: (id) => Number(id) === 1, stateId: 2 }), true);
  assert.equal(isForeignDiplomaticView({ usesSeats: true, ownsState: (id) => Number(id) === 1, stateId: 1 }), false);
  assert.equal(isForeignDiplomaticView({ usesSeats: false, ownsState: () => true, stateId: 2 }), false);
});

test('putanja ulaza i naslov diplomatskog pregleda', () => {
  assert.equal(resolveStateEntryPath(9, 4), '/simulations/9/states/4');
  assert.equal(resolveDiplomaticEyebrow(), 'Diplomatski pregled');
  assert.deepEqual(resolveViewerFocusState([{ id: 7, name: 'SFRJ' }, { id: 8, name: 'SR BiH' }]), { id: 7, name: 'SFRJ' });
  assert.equal(resolveViewerFocusState([]), null);
});

test('odnos i snaga za diplomatski pregled', () => {
  const relation = buildDiplomaticRelation({
    focusId: 1,
    focusName: 'Alfa',
    targetId: 2,
    relations: [{ stateAId: 1, stateBId: 2, value: -55 }],
    treaties: [{ id: 3, kind: 'alliance', stateAId: 2, stateBId: 1 }]
  });
  assert.equal(relation.valueLabel, '-55');
  assert.equal(relation.level, 'hostile');
  assert.equal(relation.tone, 'red');
  assert.equal(relation.treaties[0].label, 'Savez');
  assert.equal(buildDiplomaticRelation({ focusId: null, targetId: 2, relations: [], treaties: [] }), null);

  const tiles = Object.fromEntries(
    buildDiplomaticStrengthTiles({
      points: 1200,
      activeSoldierCount: 45000,
      population: 2_000_000,
      startingBudgetEur: 1_500_000,
      territoryKm2: 88000
    }).map((tile) => [tile.key, tile])
  );
  assert.ok(tiles.points.value);
  assert.ok(tiles.soldiers.value);
  assert.ok(tiles.budget.value);
  assert.match(tiles.territory.value, /km/);
});
