import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveDiplomatBenefit } from '../../../shared/diplomacy/index.js';
import { all, createEconomySimulation, run, setStateBudget, stateIdByName } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Tuđa država: „Mi i oni“, istorija odnosa, korist ambasade i radnja prema odnosu (REQ-SW-1391, Issue #894).
const { getStateComparisonRecord } = await import('../../src/services/diplomacy/stateComparisonService.js');
const { getEmbassyRecord } = await import('../../src/services/embassy/embassyReadService.js');
const { investEmbassy, sendDiplomat } = await import('../../src/services/embassy/embassyActionService.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { executeSimulationNextTurn } = await import('../../src/repositories/simulationTurnRepository.js');
const { setRelationValue } = await import('../../src/repositories/diplomacy/relationRepository.js');
const { ensureDiplomacySeeded } = await import('../../src/repositories/diplomacy/diplomacySeedRepository.js');
const { matchRule } = await import('../../src/services/multiplayer/authorizationRules.js');
const frontend = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { UNKNOWN, buildComparisonGroups, buildRelationChart, resolveForeignStep } = frontend('utils/foreignStateUi.js');
const render = (path, props) => renderInRouter(React.createElement(frontend(`components/${path}.jsx`).default, props));

async function setup() {
  const id = await createEconomySimulation();
  const severId = await stateIdByName(id, 'Sever');
  const jugId = await stateIdByName(id, 'Jug');
  await setStateBudget([severId, jugId], 10000000);
  await ensureDiplomacySeeded(id);
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [id]);
  return { id, severId, jugId };
}

const relationOf = async (id, left, right) => (await getStateComparisonRecord(id, left, right)).relationHistory.at(-1).value;

test('poređenje čita javne podatke, a istorija samo zabilježene poteze i sadašnju vrijednost', async () => {
  const { id, severId, jugId } = await setup();
  await setRelationValue(id, severId, jugId, 40, 0);
  const before = await getStateComparisonRecord(id, severId, jugId);
  assert.equal(before.own.stateId, severId);
  assert.equal(before.other.name, 'Jug');
  assert.equal(before.other.income, null, 'prihod prije prvog obračuna nije nula');
  assert.deepEqual(before.relationHistory.map((point) => point.value), [40]);

  const start = before.turnNumber;
  await executeSimulationNextTurn(id);
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [id]);
  await executeSimulationNextTurn(id);
  const after = await getStateComparisonRecord(id, jugId, severId);
  assert.deepEqual(after.relationHistory.map((point) => point.turnNumber), [start, start + 1, start + 2]);
  assert.equal(after.relationHistory[0].value, 40, 'isti par iz drugog ugla');
  assert.equal(after.relationHistory[1].value, 0, 'odnos 0 je zabilježen potez');
  assert.ok(after.other.income !== null);
  assert.equal(after.other.closedTurn, start + 1);
  await assert.rejects(getStateComparisonRecord(id, severId, severId), { code: 'state_not_found' });
});

test('poređenje je čitanje bez vlasništva, pa ne traži pravo na tuđu državu', () => {
  assert.equal(matchRule('GET', '/diplomacy/states/1/compare/2'), null);
});

test('najavljena korist diplomate jednaka je promjeni odnosa u obračunu', async () => {
  const { id, severId, jugId } = await setup();
  await setRelationValue(id, severId, jugId, 0, 0);
  const engineerId = await insertEngineer(id, {
    firstName: 'Ana', lastName: 'Anic', skill: 'development', level: 3, xp: 0, homeStateId: severId, workStateId: severId,
    universityId: null, universityName: '', graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0
  });
  await run('DELETE FROM simulation_engineers WHERE simulation_id = ? AND id != ?;', [id, engineerId]);
  const { benefit } = await getEmbassyRecord(id, severId, jugId);
  assert.deepEqual(benefit, { engineerName: 'Ana Anic', firstTurn: 1, perTurn: 2, upgrade: null });

  await investEmbassy(id, severId, jugId, { expectedLevel: 0 });
  await sendDiplomat(id, severId, jugId, { engineerId });
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [id]);
  await executeSimulationNextTurn(id);
  const first = await relationOf(id, severId, jugId);
  assert.equal(first, benefit.firstTurn);
  await run('DELETE FROM simulation_relations WHERE simulation_id = ?;', [id]);
  await executeSimulationNextTurn(id);
  assert.equal(await relationOf(id, severId, jugId), benefit.perTurn);

  const built = await getEmbassyRecord(id, severId, jugId);
  assert.equal(built.benefit.upgrade.staffNow, 2);
  assert.equal(built.benefit.upgrade.staffNext, resolveDiplomatBenefit({ level: 3, perkKey: null, perkXp: 0 }, 2, 5).perTurn);
  assert.equal((await all('SELECT level FROM simulation_embassies WHERE simulation_id = ?;', [id]))[0].level, 1);
});

test('nepoznat podatak piše „nije poznato“, a poznata nula ostaje nula', () => {
  const own = { points: 0, soldiers: 10, tanks: 1, armored: null, population: 5, budget: 7 };
  const [army] = buildComparisonGroups({ own, other: { ...own, points: null, armored: 3 } });
  const row = Object.fromEntries(army.rows.map((entry) => [entry.key, entry]));
  assert.deepEqual([row.points.own, row.points.other, row.points.share], ['0', UNKNOWN, null]);
  assert.deepEqual([row.armor.own, row.armor.other], [UNKNOWN, '4']);
  assert.equal(row.soldiers.share, 50);
});

test('glavna radnja prati odnos, sklopljene sporazume i zabrane', () => {
  const row = (level, changes = {}) => ({ stateId: 2, name: 'Jug', level, treaties: [], warIds: [], embassy: null, embassyBlocker: null, ...changes });
  assert.equal(resolveForeignStep(row('hostile')).kind, 'ultimatum');
  assert.equal(resolveForeignStep(row('cold')).treatyKind, 'non_aggression');
  assert.equal(resolveForeignStep(row('neutral')).treatyKind, 'trade');
  assert.equal(resolveForeignStep(row('neutral', { treaties: [{ kind: 'trade' }] })).treatyKind, 'non_aggression');
  assert.equal(resolveForeignStep(row('friendly')).treatyKind, 'alliance');
  assert.equal(resolveForeignStep(row('friendly'), { limits: { denials: { 2: { alliance: 'zabrana' } } } }).treatyKind, 'trade');
  assert.deepEqual([resolveForeignStep(row('hostile', { atWar: true, warIds: [9] })).kind, resolveForeignStep(row('warm', { awaitingCount: 1 })).kind], ['war', 'talks']);
  assert.equal(resolveForeignStep(row('cold', { treaties: [{ kind: 'trade' }, { kind: 'non_aggression' }] })).label, undefined);
});

test('grafikon: nula je u okviru, a jedna tačka se ne crta kao kretanje', () => {
  assert.equal(buildRelationChart([{ turnNumber: 1, value: 5 }], 100, 50), null);
  const { zero, points } = buildRelationChart([{ turnNumber: 1, value: -60 }, { turnNumber: 2, value: -50 }], 100, 50);
  assert.ok(zero >= 0 && zero <= 50);
  assert.ok(points[1].y < points[0].y);
  assert.match(render('state/foreign/RelationHistoryChart', { history: [] }), /Raniji potezi nisu zabilježeni/);
});

test('ambasada piše korist koju je izračunao server, a republika svoje uslove', () => {
  const record = { level: 0, upgradeCost: 15000, budget: 20000, benefit: { engineerName: null, firstTurn: 0.75, perTurn: 1.5, upgrade: null } };
  const html = render('embassy/EmbassyBuilding', { record });
  assert.match(html, /donosi \+1,5 odnosa po potezu, prvi potez \+0,75/);
  assert.doesNotMatch(html, /\+0%/);
  const member = { stateId: 2, relationToConfederation: 66, strength: 44, independenceDesire: 5, leverageMode: 'balans', hasPlayer: false, rights: { contributionPercent: 50, armyAllowed: false, unAllowed: false } };
  const internal = render('state/foreign/ForeignMemberSection', { simulationId: 1, stateId: 3, member, link: 'member' });
  assert.match(internal, /50% bruto prihoda poteza/);
  assert.match(internal, /kfMember=2/);
});
