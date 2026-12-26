import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, executeSimulationNextTurn, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { awardTender, createTender } = await import('../../src/services/companies/tenderService.js');
const { getTenderLimits } = await import('../../src/services/companies/tenderLimitsService.js');
const { loadIndustryContext } = await import('../../src/services/companies/companyContextService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');

// #1100 (REQ-SW-1483..1486): apsolutni maksimum na tenderu i poseban model firme koja kategoriju vec proizvodi.
async function setup(budget = 90000000) {
  const simulationId = await createSimulation('Tender');
  const stateId = await createState(simulationId, 'Kupac', 40000);
  const { armyId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await run('UPDATE simulation_states SET starting_budget = ? WHERE id = ?;', [budget, stateId]);
  await ensureSimulationCompanies(simulationId);
  return { simulationId, request: { stateId, armyId, category: 'small_arms', quantity: 600 } };
}

const setTech = (simulationId, level) => run(`UPDATE simulation_company_competencies SET tech_level = ?, peak_level = ?
  WHERE category = 'small_arms' AND company_id IN (SELECT id FROM simulation_companies WHERE simulation_id = ?);`, [level, level, simulationId]);
const rejects = (promise, code, pattern) => assert.rejects(promise, (error) => error.code === code && pattern.test(error.message));

test('uslov iznad apsolutnog maksimuma se odbija prije raspisivanja', async () => {
  const { simulationId, request } = await setup();
  await rejects(createTender(simulationId, { ...request, minPoints: 1.4 }), 'criteria_above_maximum', /najviše 1,39/);
  await rejects(createTender(simulationId, { ...request, minAttack: 2.2 }), 'criteria_above_maximum', /najviše 2,16/);
  const tender = await createTender(simulationId, { ...request, minPoints: 1.39 });
  assert.equal(tender.status, 'open');
  assert.ok(tender.bids.every((bid) => bid.status === 'declined'));
  const orion = tender.bids.find((bid) => bid.companyName === 'Orion' || /Orion/.test(bid.companyName));
  assert.match(orion.reason, /poeni po jedinici 0,\d+ od traženih 1,39/, 'razlog kaže koliko firma može i koliko se traži');
});

test('pregled granica daje najjaci model na marketu i ono sto kompanije sada mogu razviti', async () => {
  const { simulationId } = await setup();
  const limits = await getTenderLimits(simulationId);
  assert.equal(Object.keys(limits).length, 7);
  assert.ok(limits.small_arms.best.name && limits.small_arms.best.companyName);
  assert.ok(limits.small_arms.reach.points > limits.small_arms.best.points, 'poseban model je jaci od gotovog');
});

test('firma sa puskama razvija jaci model po uslovima, ugovor se proizvodi i isporucuje', async () => {
  const { simulationId, request } = await setup();
  await setTech(simulationId, 0.6);
  const tender = await createTender(simulationId, { ...request, minPoints: 1 });
  const bid = tender.bids.find((entry) => entry.status === 'offered' && entry.details.mode === 'special');
  assert.ok(bid, JSON.stringify(tender.bids.map((entry) => entry.reason)));
  assert.ok(bid.points >= 1 && bid.details.level <= 0.9);
  assert.ok(bid.advanceAmount > 0 && bid.firstDeliveryTurn > tender.createdTurn + 3);

  const awarded = await awardTender(simulationId, tender.id, { bidId: bid.id });
  assert.equal(awarded.status, 'development');
  const [project] = await all('SELECT * FROM simulation_company_projects WHERE simulation_id = ? AND project_type = ?;', [simulationId, 'special']);
  assert.equal(project.company_id, bid.companyId);
  const [product] = await all("SELECT * FROM simulation_company_products WHERE simulation_id = ? AND phase = 'development';", [simulationId]);
  assert.deepEqual([product.attack, product.defense, product.health], [bid.attack, bid.defense, bid.health], 'model iz ugovora je model iz ponude');
  const { offers } = await getMarketOffers(simulationId, { stateId: request.stateId });
  assert.ok(!offers.some((offer) => offer.id === product.id), 'model u razvoju nije na marketu');

  const [before] = await all('SELECT tech_level FROM simulation_company_competencies WHERE company_id = ? AND category = ?;', [bid.companyId, 'small_arms']);
  const [[linesBefore]] = [await all("SELECT COUNT(*) AS n FROM simulation_company_lines WHERE company_id = ? AND category = 'small_arms' AND state != 'sold';", [bid.companyId])];
  for (let turn = 0; turn < bid.lastDeliveryTurn - tender.createdTurn + 1; turn += 1) await executeSimulationNextTurn(simulationId);
  const [contract] = await all('SELECT status, quantity FROM simulation_procurement_contracts WHERE id = ?;', [awarded.contractId]);
  assert.equal(contract.status, 'completed');
  const [stack] = await all('SELECT SUM(quantity) AS total, MAX(attack) AS attack FROM simulation_army_weapon_stacks WHERE army_id = ?;', [request.armyId]);
  assert.equal(Number(stack.total), 600);
  const [after] = await all('SELECT tech_level FROM simulation_company_competencies WHERE company_id = ? AND category = ?;', [bid.companyId, 'small_arms']);
  assert.ok(after.tech_level > before.tech_level, 'razvoj posebnog modela dize znanje firme');
  const [lines] = await all("SELECT COUNT(*) AS n FROM simulation_company_lines WHERE company_id = ? AND category = 'small_arms' AND state != 'sold';", [bid.companyId]);
  assert.ok(lines.n >= linesBefore.n, 'poseban model koristi postojece linije');
  const [launched] = await all('SELECT phase FROM simulation_company_products WHERE id = ?;', [product.id]);
  assert.notEqual(launched.phase, 'development');
});

test('model preko granice kosta vise od svoje snage, a kapacitet ugovora u razvoju je zauzet', async () => {
  const { simulationId, request } = await setup();
  await setTech(simulationId, 0.9);
  const plain = (await createTender(simulationId, { ...request, minPoints: 1.15 })).bids.filter((entry) => entry.details.mode === 'special' && entry.status === 'offered')[0];
  const other = await setup();
  await setTech(other.simulationId, 0.9);
  const tender = await createTender(other.simulationId, { ...other.request, minPoints: 1.38 });
  const over = tender.bids.find((entry) => entry.details.mode === 'special' && entry.status === 'offered');
  assert.equal(plain.details.overLimitShare < 0.1, true);
  assert.ok(over.details.overLimitShare > 0.15 && over.details.overLimitSurcharge > 0.5);
  assert.ok(over.unitPrice / over.points > 1.5 * (plain.unitPrice / plain.points), 'poen preko granice je znatno skuplji');

  const free = async () => (await loadIndustryContext(other.simulationId)).productViews
    .filter((product) => product.companyId === over.companyId && product.category === 'small_arms').reduce((sum, product) => sum + product.producibleUnits, 0);
  const before = await free();
  await awardTender(other.simulationId, tender.id, { bidId: over.id });
  assert.ok(await free() < before, 'druge ponude ne racunaju na kapacitet koji ceka poseban model');
});
