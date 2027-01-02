import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { all, createEconomySimulation, run, stateIdByName, setStateBudget } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1448 (Issue #912): gdje su inženjeri države i šta donose slobodni.
const cityActions = await import('../../src/services/simulationCityActionService.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { getSimulationEngineersRecord } = await import('../../src/services/education/engineerReadService.js');
const { loadStateTurnIncomes } = await import('../../src/repositories/simulationStateIncomeRepository.js');
const { filterEngineers, readEngineerFilters } = await import('../../../frontend/src/utils/engineerFilters.js');
const { buildPlacement, describeOffer } = await import('../../../frontend/src/utils/engineerPlacementUi.js');
const EngineerPlacement = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/education/EngineerPlacement.jsx', import.meta.url))).default;
const EMPTY = { government: 0, employed: 0, diplomat: 0, unemployed: 0, offer: { count: 0, incomeGain: 0 }, byState: [] };

async function addEngineer(simulationId, homeId, workId, { skill = 'productivity', factoryId = null } = {}) {
  const { lastID } = await run(
    `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, level, xp, nationality_state_id, home_state_id,
       work_state_id, factory_id, graduated_turn, joined_factory_turn, arrived_state_turn)
     VALUES (?, 'Ana', 'Ilić', ?, 5, 0, ?, ?, ?, ?, 0, 0, 0);`,
    [simulationId, skill, homeId, homeId, workId, factoryId]
  );
  return lastID;
}

test('svaki inženjer je na jednom mjestu, zbir je ukupan broj, a dobitak je stvarna razlika prihoda', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const [other] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND id <> ? AND is_confederation = 0 AND is_un_entity = 0 LIMIT 1;', [simulationId, severId]);
  await setStateBudget(severId, 100000000);
  const [capital] = await all('SELECT id FROM simulation_cities WHERE state_id = ? ORDER BY is_capital DESC, id;', [severId]);
  const placementOf = async () => {
    const { education } = await getSimulationStateRecord(simulationId, severId);
    // Raspored po vrsti mjesta i otvorena mjesta (REQ-SW-1747) provjerava engineerOpenings1747.test.js.
    const { byKind, openSeats, freeByProfession, ...placement } = education.placement;
    return { ...education, placement, full: education.placement };
  };
  const minister = await addEngineer(simulationId, severId, severId);
  const free = await addEngineer(simulationId, severId, severId);
  await addEngineer(simulationId, severId, Number(other.id));
  await run("INSERT INTO simulation_government_posts (simulation_id, state_id, post, engineer_id, appointed_turn) VALUES (?, ?, 'finance', ?, 0);", [simulationId, severId, minister]);
  await run('DELETE FROM simulation_factories WHERE simulation_id = ?;', [simulationId]);
  const without = (await placementOf()).placement;
  assert.deepEqual(without, { ...EMPTY, government: 1, unemployed: 1 }, 'bez fabrike nema dobitka, a inženjer u inostranstvu se ne broji');

  await cityActions.buildCityFactory(simulationId, capital.id, { name: 'Kombinat' });
  const { placement, full, engineerCount } = await placementOf();
  assert.equal(placement.offer.count, 1);
  assert.ok(placement.offer.incomeGain > 0);
  assert.equal(placement.government + placement.employed + placement.diplomat + placement.unemployed, engineerCount);

  const { engineers } = await getSimulationEngineersRecord(simulationId);
  for (const part of buildPlacement({ simulationId, stateId: severId, placement: full }).parts) {
    const filters = readEngineerFilters(new URL(part.href, 'http://x').searchParams);
    assert.equal(filterEngineers(engineers, { ...filters, stateIds: new Set([String(severId)]) }).length, part.count, part.label);
  }

  const incomeOf = async () => (await loadStateTurnIncomes(simulationId)).incomes.get(severId).grossIncome;
  const before = await incomeOf();
  const [factory] = await all('SELECT id FROM simulation_factories WHERE city_id = ?;', [capital.id]);
  await run('UPDATE simulation_engineers SET factory_id = ? WHERE id = ?;', [factory.id, free]);
  assert.ok(Math.abs(await incomeOf() - before - placement.offer.incomeGain) < 1e-6);
  assert.deepEqual((await placementOf()).placement, { ...EMPTY, government: 1, employed: 1 });
});

test('objašnjenje slobodnih zavisi od fabrika i dobitka', () => {
  assert.equal(describeOffer(EMPTY), '');
  assert.match(describeOffer({ unemployed: 3, offer: { count: 0, incomeGain: 0 } }), /Izgradi fabriku, imenuj ih u vladu ili pošalji u ambasadu/);
  assert.match(describeOffer({ unemployed: 3, offer: { count: 3, incomeGain: 1200.4 } }), /U fabrike mogu ući 3 slobodna inženjera, što donosi oko \+1\.200/);
  assert.match(describeOffer({ unemployed: 1, offer: { count: 1, incomeGain: 0 } }), /može ući 1 slobodan inženjer\. Prihod se ne mijenja/);
});

test('ekran pokazuje dijelove, republike i kako se dobijaju inženjeri', () => {
  const render = (placement) => renderInRouter(React.createElement(EngineerPlacement, { simulationId: 7, state: { id: 1 }, placement }));
  const html = render({ ...EMPTY, government: 2, unemployed: 5, byState: [{ stateId: 3, name: 'Hrvatska', count: 4 }, { stateId: 5, name: 'Srbija', count: 3 }] });
  for (const text of ['Gdje su inženjeri', 'ukupno 7', 'U vladi', 'U fabrikama', 'Diplomate', 'Slobodni', 'Po republikama', 'Hrvatska', 'Srbija']) assert.ok(html.includes(text), text);
  assert.match(html, /engineers\?scope=(all|mine)&amp;state=1&amp;place=work&amp;status=unemployed/);
  assert.match(render(EMPTY), /Još nema inženjera.*Inženjere školuju univerziteti/);
});
