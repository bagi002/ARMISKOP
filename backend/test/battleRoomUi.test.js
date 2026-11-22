import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadFrontendModule } from './frontendRenderHarness.js';

// Detalj bitke kao ratna soba (REQ-SW-627): boje strana, plocice, front, runde sa gubicima i odluke po ulozi.
const ui = loadFrontendModule(fileURLToPath(new URL('../../frontend/src/utils/battleRoomUi.js', import.meta.url)));

const BATTLE = {
  id: 4, status: 'active', isContact: false, attackerSide: 'A', defenderSide: 'B', attackerStateId: 1, defenderStateId: 2,
  attackerStateName: 'Sever', defenderStateName: 'Jug', targetTerritory: 100, backlineTerritory: 100, frontPosition: 30,
  attackerThreshold: 50, canAttackerConclude: false, canDefenderConclude: false, roundsPlayed: 2, createdYear: 1960, createdMonth: 3
};
const WAR = {
  id: 9, status: 'active',
  participants: [{ stateId: 1, stateColor: '#aa0000', side: 'A', status: 'active' }, { stateId: 2, stateColor: null, side: 'B', status: 'active' }],
  sideA: { participants: [{ stateId: 1, stateColor: '#aa0000', status: 'active' }] },
  sideB: { participants: [{ stateId: 2, stateColor: null, status: 'active' }] }
};
const ROUNDS = [
  { id: 11, roundNumber: 1, resolvedYear: 1960, resolvedMonth: 6, frontShift: 40, frontPositionBefore: 0, frontPositionAfter: 40 },
  { id: 12, roundNumber: 2, resolvedYear: 1960, resolvedMonth: 9, frontShift: -10, frontPositionBefore: 40, frontPositionAfter: 30, balance: { manuallyAdjusted: true } }
];
const CASUALTIES = [
  { roundId: 11, side: 'attacker', lostQuantity: 3 }, { roundId: 11, side: 'defender', lostQuantity: 7 }, { roundId: 12, side: 'attacker', lostQuantity: 5 }
];

test('boje strana: drzava koja se bori, inace boja strane rata', () => {
  assert.deepEqual(ui.resolveBattleColors(WAR, BATTLE), { attacker: '#aa0000', defender: 'var(--ui-blue)' });
});

test('plocice: runde opisane kao u ratnom hubu, teritorija u igri; bitka susreta bez teritorije', () => {
  const tiles = Object.fromEntries(ui.buildBattleTiles(BATTLE, ROUNDS).map((tile) => [tile.key, tile]));
  assert.match(tiles.rounds.hint, /^Runda 2: odbrana potiskuje/);
  assert.equal(tiles.territory.value, '100 km²');
  const contact = Object.fromEntries(ui.buildBattleTiles({ ...BATTLE, isContact: true }, []).map((tile) => [tile.key, tile]));
  assert.equal(contact.territory.value, 'Nema');
  assert.equal(contact.rounds.hint, 'Prva runda jos nije odigrana');
});

test('front: polozaj na skali, popuna od pocetne linije i vodeca strana', () => {
  const scale = ui.buildFrontScale(BATTLE);
  assert.equal(scale.origin, 50);
  assert.equal(scale.current, 65);
  assert.deepEqual(scale.fill, { from: 50, width: 15 });
  assert.equal(scale.leader, 'attacker');
  assert.equal(scale.markers.length, 4);
});

test('runde: najnovija prva, pomak fronta i gubici strana iz te runde', () => {
  const timeline = ui.buildRoundTimeline(ROUNDS, CASUALTIES);
  assert.deepEqual(timeline.map((entry) => entry.title), ['Runda 2', 'Runda 1']);
  assert.equal(timeline[0].tone, 'defender');
  assert.match(timeline[0].shift, /^odbrana potiskuje/);
  assert.deepEqual(timeline[0].losses, { attacker: 5, defender: 0 });
  assert.equal(timeline[0].adjusted, true);
  assert.deepEqual(timeline[1].losses, { attacker: 3, defender: 7 });
  assert.equal(ui.buildRoundTimeline(ROUNDS, CASUALTIES, { isContact: true })[0].shift, 'front miruje');
});

test('odluke: samo za uloge kojima igrac smije da djeluje; mir vodi na rat sa ?peace=1; zavrsena bitka nema odluka', () => {
  const side = (engaged) => ({ engagements: Array.from({ length: engaged }, (_, index) => ({ status: 'active', id: index })) });
  const detail = { battle: BATTLE, war: WAR, simulation: { id: 3 }, attacker: side(2), defender: side(0) };
  const onlyDefender = ui.buildBattleDecisions({ detail, canAct: (role) => role === 'defender' });
  assert.deepEqual(onlyDefender.roles.map((group) => group.role), ['defender']);
  const decisions = Object.fromEntries(onlyDefender.roles[0].decisions.map((entry) => [entry.key, entry]));
  assert.equal(decisions.withdraw.disabled, true, 'bez angazovanih jedinica nema povlacenja');
  assert.equal(decisions.conclude.disabled, true);
  assert.equal(decisions.reinforce.to, '/simulations/3/map');
  assert.equal(onlyDefender.peace.to, '/simulations/3/wars/9?peace=1');
  assert.deepEqual(ui.buildBattleDecisions({ detail, canAct: () => false }), { roles: [], peace: null });
  const contact = ui.buildBattleDecisions({ detail: { ...detail, battle: { ...BATTLE, isContact: true } }, canAct: () => true });
  assert.ok(contact.roles[0].decisions.every((entry) => entry.key !== 'conclude'), 'bitka susreta nema rucni zavrsetak');
  assert.deepEqual(ui.buildBattleDecisions({ detail: { ...detail, battle: { ...BATTLE, status: 'completed' } }, canAct: () => true }).roles, []);
});
