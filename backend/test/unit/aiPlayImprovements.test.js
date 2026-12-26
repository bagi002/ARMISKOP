import test from 'node:test';
import assert from 'node:assert/strict';
import { createHexGrid } from '../../../shared/map/hexGrid.js';
import {
  assessStalemate, buildStalemateTerms, buildVictoryTerms, computeWarTension,
  decideCeasefireOffer, evaluatePeaceTerms, hasMeaningfulLead, planIdleInvestTransfers,
  resolveMilitaryDesire
} from '../../../shared/government/index.js';
import { buildBudgetRequest, planMoveFight } from '../../../shared/military/index.js';

// REQ-SW-548: dubinska poboljsanja AI igre.

const peaceParams = {
  stalemateTurns: 6, exhaustionTurns: 24, offerVictoryPeace: true, ceasefireTurns: 8, victoryReparationsPercent: 5
};
const flat = (from, to, territory) => Array.from({ length: to - from + 1 }, (_, index) => ({
  turnNumber: from + index, territory
}));

test('pobjednik trazi reparacije od gubitnika (reparationsPayer=receiver)', () => {
  const victory = buildVictoryTerms(peaceParams);
  assert.equal(victory.reparationsPayer, 'receiver');
  const ahead = buildStalemateTerms(peaceParams, { weHold: 10, theyHold: 2 });
  assert.equal(ahead.reparationsPayer, 'receiver');
  const params = { acceptReparationsPercent: 3, rejectKeepOccupied: true };
  const reject = evaluatePeaceTerms(victory, { weHold: 0, theyHold: 10, weLost: false }, params);
  assert.equal(reject.verdict, 'reject');
  assert.match(reject.reason, /plaćamo reparacije/);
});

test('iscrpljenost iza nudi keep_occupied bez reparacija (prekida AI-AI pat)', () => {
  const concede = buildStalemateTerms(peaceParams, { weHold: 2, theyHold: 10 }, { exhausted: true });
  assert.equal(concede.template, 'keep_occupied');
  assert.equal(concede.reparationsPercent, 0);
  const exhaustion = assessStalemate({ history: flat(1, 30, 80), warStartTurn: 1, turnNumber: 30 }, peaceParams);
  assert.equal(exhaustion.exhausted, true);
});

test('1 celija prednosti nije dovoljna da se odbije prekid vatre', () => {
  assert.equal(hasMeaningfulLead(1, 0), false);
  assert.equal(hasMeaningfulLead(12, 2), true);
  const history = flat(1, 10, 100);
  const tiny = decideCeasefireOffer(
    { history, assessment: { lost: false, reasons: [] }, weHold: 1, theyHold: 0 },
    { losingTurns: 3 }
  );
  assert.equal(tiny.accept, true);
});

test('ratna zelja vojske + invests; odbrambeni sektori traze rast', () => {
  const peace = resolveMilitaryDesire({ fill: 100, growth: 100, atWar: false, cap: 1000 });
  assert.equal(peace.desired, 200);
  assert.equal(peace.invests, false);
  const war = resolveMilitaryDesire({ fill: 100, growth: 100, atWar: true, cap: 1000, surplus: 0 });
  assert.equal(war.desired, 270);
  assert.equal(war.invests, true);

  const COLS = 10;
  const ROWS = 10;
  const cell = (col, row) => row * COLS + col;
  const capital = cell(1, 5);
  const units = [{
    id: 1, armyId: 1, stateId: 1, parentId: null, unitType: 'infantry', cell: capital,
    strength: 50, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false
  }];
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cell(col, row), col < 5 ? 1 : 2);
  }
  units.push({
    id: 50, armyId: 2, stateId: 2, parentId: null, unitType: 'infantry', cell: cell(5, 5),
    strength: 400, order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false
  });
  const world = {
    armyId: 1, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100 }, baseCell: capital,
    cities: [{ id: 1, stateId: 1, name: 'Grad', cell: capital }],
    airBases: [], units, armyUnits: units,
    armyGroups: [{ id: 1, parentId: null, type: 'unit', isDefault: false }],
    battles: [], goals: [{ id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 0 } }],
    cellCounts: new Map(), stateNames: { 2: 'Neprijatelj' }
  };
  const request = buildBudgetRequest({
    offers: { small_arms: { price: 10, points: 1 } }, referencePrices: { small_arms: 10 },
    groups: [], reserveCounts: {}, pendingByCategory: {}
  }, world, { salary: 0, upkeep: 0, installments: 0 });
  assert.ok(request.growthLines.some((line) => line.missingPoints > 0), 'odbrambeni sektor mora tražiti rast');
});

test('vec u ratu snizava napetost za novi front', () => {
  const base = {
    relation: -80, casusBelli: ['nasa teritorija'], superiority: 1.5, militaristic: true,
    pact: false, unRestricted: false, poorFunds: false
  };
  const idle = computeWarTension({ ...base, activeWars: 0 });
  const busy = computeWarTension({ ...base, activeWars: 1 });
  assert.ok(busy.value <= idle.value - 25, `očekivano -30: idle=${idle.value} busy=${busy.value}`);
  assert.ok(busy.parts.some((part) => part.label.startsWith('već u ratu')));
});

test('u ratu zaglavljeni visak industrije ide i Vojsci', () => {
  const { actions } = planIdleInvestTransfers({
    balances: { industry: 5000, education: 0, infrastructure: 0, military: 0 },
    mandatoryNext: {},
    labels: { industry: 'Industrija', education: 'Obrazovanje', military: 'Vojska' },
    keepSpentByKey: { industry: 0 },
    idleKeys: ['industry'],
    receiverWeights: { military: 2, education: 1 }
  });
  assert.ok(actions.some((action) => action.to === 'military'));
  assert.ok(actions.some((action) => action.to === 'education'));
});

test('odbrana ima prioritet nad neostvarivim napadom (REQ-SW-548)', () => {
  const COLS = 40;
  const ROWS = 40;
  const cellOf = (col, row) => row * COLS + col;
  const capital = cellOf(5, 20);
  const front = cellOf(18, 20);
  const make = (id, stateId, cell, strength) => ({
    id, armyId: 10, stateId, parentId: null, unitType: 'infantry', cell, strength,
    order: null, engagedBattleId: null, zone: 'active', phase: null, baseBound: false
  });
  const own = [
    make(1, 1, capital, 200),
    make(2, 1, capital, 150),
    make(3, 1, capital, 100)
  ];
  const holderByCell = new Map();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) holderByCell.set(cellOf(col, row), col < 20 ? 1 : 2);
  }
  const world = {
    armyId: 10, stateId: 1, grid: createHexGrid(COLS, ROWS), holderByCell,
    relations: { enemies: { 1: [2] }, allies: {}, ownStates: { 1: [1] }, passage: {} },
    ownStates: new Set([1]), enemyStates: new Set([2]), isAllowed: () => true,
    rules: { airBaseRadiusKm: 100, retreatKm: 40 }, baseCell: capital,
    cities: [{ id: 1, stateId: 1, name: 'Prijestonica', cell: capital }],
    airBases: [], units: own, armyUnits: own,
    armyGroups: own.map((entry) => ({ id: entry.id, parentId: null, type: 'unit', isDefault: false })),
    battles: [],
    goals: [
      { id: 1, kind: 'defend_state', priority: 1, params: { reserveSharePercent: 0 } },
      { id: 2, kind: 'attack_state', priority: 2, params: { targetStateId: 2, maxTerritoryPercent: 100 } }
    ],
    cellCounts: new Map(), stateNames: { 2: 'Neprijatelj' }
  };
  world.units.push(make(50, 2, front, 2000));
  const plan = planMoveFight(world, {
    reserveSharePercent: 0, defenseFactor: 1.2, attackSuperiority: 1.5,
    peaceBorderWatch: true, airRatio: 1.2, reinforceRatio: 1.2, reinforceKm: 80, allowRetreat: true
  });
  assert.ok(plan.notes.some((note) => /napad odložen|nedostaje snage|Sektora bez/.test(note))
    || plan.actions.some((action) => String(action.reason).includes('prijetnja')),
  `očekivana odbrana ili odlozeni napad: ${JSON.stringify(plan.notes)} / ${plan.actions.map((a) => a.reason).join(' | ')}`);
  assert.ok(!plan.actions.some((action) => action.payload?.type === 'attack'),
    'neostvariv napad ne smije krenuti');
});
