import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveGroupAvailability,
  summarizeSelection,
  toggleGroupSelection,
  validateSelection
} from '../../frontend/src/utils/battleForceSelectionUi.js';
import {
  requiresTerritorialActor,
  resolveConflictStep,
  resolveLeadingCandidates,
  resolveTerritorialOptions,
  resolveTerritorialStateId,
  validateBattleStep
} from '../../frontend/src/utils/battleWizardUi.js';
import { filterAndSortWars, formatWarDuration } from '../../frontend/src/utils/simulationWarsUi.js';
import { buildFrontMarkers, resolveConclusionHint, resolveFrontScalePercent } from '../../frontend/src/utils/simulationBattleUi.js';

function group(overrides) {
  return {
    id: 1,
    armyId: 1,
    parentGroupId: null,
    type: 'unit',
    name: 'Jedinica',
    depth: 0,
    totalQuantity: 10,
    totalPoints: 500,
    groundOccupationQuantity: 10,
    engagedBattleId: null,
    engagedBattleName: null,
    hasEngagedDescendant: false,
    ...overrides
  };
}

test('već angazovana jedinica i prazna jedinica nisu izborive', () => {
  const engaged = group({ id: 2, engagedBattleId: 7, engagedBattleName: 'Bitka za prevoj' });
  const empty = group({ id: 3, totalQuantity: 0 });

  assert.equal(resolveGroupAvailability(engaged, [engaged]).selectable, false);
  assert.match(resolveGroupAvailability(engaged, [engaged]).reason, /Bitka za prevoj/);
  assert.equal(resolveGroupAvailability(empty, [empty]).selectable, false);
  assert.match(resolveGroupAvailability(empty, [empty]).reason, /Nema naoružanja/);
});

test('holding koji sadrži angazovanog potomka nije izboriv', () => {
  const holding = group({ id: 10, type: 'holding', hasEngagedDescendant: true });

  assert.equal(resolveGroupAvailability(holding, [holding]).selectable, false);
});

test('izbor roditelja uklanja već izabrane potomke i obrnuto', () => {
  const parent = group({ id: 20, type: 'holding' });
  const child = group({ id: 21, parentGroupId: 20 });
  const groups = [parent, child];

  assert.deepEqual(toggleGroupSelection([21], parent, groups), [20]);
  assert.deepEqual(toggleGroupSelection([20], child, groups), [21]);
  assert.deepEqual(toggleGroupSelection([20], parent, groups), []);
});

test('izbor bez kopnene komponente je odbijen lokalnom validacijom', () => {
  const airOnly = group({ id: 30, groundOccupationQuantity: 0 });
  const forces = [{ participantId: 1, stateName: 'Država', armies: [{ id: 1, name: 'Vojska', groups: [airOnly] }] }];
  const summary = summarizeSelection([30], forces);

  assert.equal(summary.unitCount, 1);
  assert.match(validateSelection(summary), /kopneno sredstvo/);
});

test('wizard odbija cilj veći od zaleđa i od raspolozive teritorije', () => {
  const sides = {
    A: { participants: [{ id: 1, side: 'A', status: 'active', participantType: 'state', stateId: 11 }] },
    B: { participants: [{ id: 2, side: 'B', status: 'active', participantType: 'state', stateId: 22 }] }
  };
  const availabilityByStateId = new Map([
    [11, { stateId: 11, name: 'Napadačka', territories: 100, reserved: 0, available: 100 }],
    [22, { stateId: 22, name: 'Odbrambena', territories: 100, reserved: 80, available: 20 }]
  ]);
  const baseDraft = { name: 'Bitka', attackerParticipantId: 1, defenderParticipantId: 2 };

  assert.match(
    validateBattleStep(2, { ...baseDraft, targetTerritory: '50', backlineTerritory: '10' }, { sides, availabilityByStateId }),
    /ne smije biti veća od zaleđa/
  );
  assert.match(
    validateBattleStep(2, { ...baseDraft, targetTerritory: '50', backlineTerritory: '50' }, { sides, availabilityByStateId }),
    /Odbrambena/
  );
  assert.equal(
    validateBattleStep(2, { ...baseDraft, targetTerritory: '20', backlineTerritory: '20' }, { sides, availabilityByStateId }),
    ''
  );
});

test('wizard traži vodeće aktere sa suprotnih strana', () => {
  const sides = {
    A: {
      participants: [
        { id: 1, side: 'A', status: 'active', participantType: 'state', stateId: 11 },
        { id: 3, side: 'A', status: 'active', participantType: 'state', stateId: 33 }
      ]
    },
    B: { participants: [{ id: 2, side: 'B', status: 'active', participantType: 'state', stateId: 22 }] }
  };

  assert.match(
    validateBattleStep(1, { name: 'Bitka', attackerParticipantId: 1, defenderParticipantId: 3 }, { sides }),
    /suprotnim stranama/
  );
  assert.equal(validateBattleStep(1, { name: 'Bitka', attackerParticipantId: 1, defenderParticipantId: 2 }, { sides }), '');
});

test('serverski konflikt vraća korisnika na odgovarajuci korak wizarda', () => {
  assert.equal(resolveConflictStep('battle_cooldown_active'), 1);
  assert.equal(resolveConflictStep('ceasefire_active'), 1);
  assert.equal(resolveConflictStep('target_territory_unavailable'), 2);
  assert.equal(resolveConflictStep('unit_already_engaged'), 3);
  assert.equal(resolveConflictStep('nepoznat_kod'), null);
});

test('lista ratova odvaja aktivne i završene i pretrazuje po ucesniku', () => {
  const wars = [
    {
      id: 1,
      name: 'Sjeverni rat',
      status: 'active',
      sideAName: 'Sever',
      sideBName: 'Jug',
      participants: [{ stateName: 'Alfa' }],
      startTurnNumber: 1,
      durationMonths: 6,
      participantCount: 2,
      totalLostQuantity: 5,
      battleCount: 1
    },
    {
      id: 2,
      name: 'Stari sukob',
      status: 'completed',
      sideAName: 'Istok',
      sideBName: 'Zapad',
      participants: [{ stateName: 'Beta' }],
      startTurnNumber: 0,
      durationMonths: 12,
      participantCount: 2,
      totalLostQuantity: 40,
      battleCount: 3
    }
  ];
  const controls = { activeTab: 'active', searchTerm: '', sortKey: 'start', sortDirection: 'desc' };

  assert.deepEqual(filterAndSortWars(wars, controls).map((war) => war.id), [1]);
  assert.deepEqual(filterAndSortWars(wars, { ...controls, activeTab: 'completed' }).map((war) => war.id), [2]);
  assert.deepEqual(filterAndSortWars(wars, { ...controls, searchTerm: 'alfa' }).map((war) => war.id), [1]);
  assert.deepEqual(filterAndSortWars(wars, { ...controls, searchTerm: 'beta' }).map((war) => war.id), []);
});

test('trajanje rata se prikazuje u godinama i mesecima', () => {
  assert.equal(formatWarDuration(0), '0 mes.');
  assert.equal(formatWarDuration(9), '9 mes.');
  assert.equal(formatWarDuration(24), '2 god.');
  assert.equal(formatWarDuration(27), '2 god. i 3 mes.');
});

test('skala fronta mapira zaleđe, nulu i cilj na ispravne pozicije', () => {
  assert.equal(resolveFrontScalePercent(-100, 100, 100), 0);
  assert.equal(resolveFrontScalePercent(0, 100, 100), 50);
  assert.equal(resolveFrontScalePercent(100, 100, 100), 100);

  const markers = buildFrontMarkers({ targetTerritory: 100, backlineTerritory: 100, attackerThreshold: 50 });

  assert.deepEqual(markers.map((marker) => marker.key), ['backline', 'origin', 'threshold', 'target']);
  assert.equal(markers[2].percent, 75);
});

test('blokirana akcija završetka prikazuje tačan neispunjen uslov', () => {
  const battle = {
    status: 'active',
    frontPosition: 3,
    attackerThreshold: 50,
    canAttackerConclude: false,
    canDefenderConclude: false
  };

  assert.match(resolveConclusionHint(battle, 'attacker'), /najmanje 50 km2/);
  assert.match(resolveConclusionHint(battle, 'defender'), /bar 1 km2/);
  assert.match(resolveConclusionHint({ ...battle, status: 'completed' }, 'attacker'), /samo za čitanje/);
});
