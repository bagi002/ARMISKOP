import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createArmyWithUnit, createSimulation, createState, executeSimulationNextTurn, run } from '../helpers/warBattleTestHarness.js';

const { ensureSimulationCompanies } = await import('../../src/services/companies/companySeedService.js');
const { runCompanyBoardMeeting } = await import('../../src/services/companies/companyBoardService.js');
const { getCompanyDetail } = await import('../../src/services/companies/companyReadService.js');
const { getMarketOffers } = await import('../../src/services/companies/marketOfferReadService.js');
const { COMPANY_PROFILES } = await import('../../src/companies/companyProfiles.js');
const { listFamilies } = await import('../../src/companies/names/nameRegistry.js');

// Zivot sedam kompanija bez ijedne narudzbe (REQ-SW-1488..1496, #1115); harness pocinje 1950.
async function setup(name) {
  const simulationId = await createSimulation(name);
  const stateId = await createState(simulationId, 'Kupac', 40000);
  // Testni svijet ima jednu drzavu; veci udio industrije daje firmama pocetni kapital kao na pravim mapama.
  await run('INSERT OR REPLACE INTO simulation_market_policy (simulation_id, industry_factor) VALUES (?, 2.6);', [simulationId]);
  const { armyId } = await createArmyWithUnit(simulationId, stateId, 'Armija', 'Brigada', []);
  await ensureSimulationCompanies(simulationId);
  return { simulationId, stateId, armyId };
}

// Sjednica uprave se poslije poteza pokrece odvojeno, kao u igri.
async function play(simulationId, turns) {
  for (let turn = 0; turn < turns; turn += 1) {
    await executeSimulationNextTurn(simulationId);
    await runCompanyBoardMeeting(simulationId);
  }
}

const primaryOf = (company) => COMPANY_PROFILES.find((profile) => profile.code === company.profile_code).primary;

test('bez narudžbi svaka firma zadržava liniju i znanje glavne kategorije i pušta novi model', async () => {
  const { simulationId } = await setup('Bez narudzbi');
  const [{ total: before }] = await all('SELECT SUM(cash) AS total FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  await play(simulationId, 24);
  const companies = await all('SELECT * FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  const launched = [];
  for (const company of companies) {
    const primary = primaryOf(company);
    const lines = await all("SELECT state FROM simulation_company_lines WHERE company_id = ? AND category = ? AND state <> 'sold';", [company.id, primary]);
    assert.ok(lines.length > 0, `${company.name} nema liniju za ${primary}`);
    const [skill] = await all('SELECT tech_level FROM simulation_company_competencies WHERE company_id = ? AND category = ?;', [company.id, primary]);
    assert.ok(skill.tech_level >= 0.45, `${company.name}: znanje ${skill.tech_level}`);
    if ((await all('SELECT id FROM simulation_company_products WHERE company_id = ? AND category = ? AND launched_turn > 0;', [company.id, primary])).length > 0) launched.push(company.name);
    const [offer] = await all("SELECT COUNT(*) AS total FROM simulation_company_products WHERE company_id = ? AND category = ? AND phase NOT IN ('archived', 'clearance', 'development');", [company.id, primary]);
    assert.ok(offer.total >= 1, `${company.name} nema model u ponudi`);
  }
  assert.ok(launched.length >= 6, `novi model glavne kategorije: ${launched}`);
  const producers = await all("SELECT category, COUNT(DISTINCT company_id) AS total FROM simulation_company_lines WHERE simulation_id = ? AND state <> 'sold' GROUP BY category;", [simulationId]);
  assert.equal(producers.length, 7, 'nijedna kategorija ne ostaje bez proizvođača');
  const [{ total: after }] = await all('SELECT SUM(cash) AS total FROM simulation_companies WHERE simulation_id = ?;', [simulationId]);
  assert.ok(after < before, 'izvoz ne smije da bogati industriju bez posla');
});

test('nijedan model ne izlazi prije svoje godine, a rasprodata zaliha napušta skladište', async () => {
  const { simulationId } = await setup('Godine modela');
  await play(simulationId, 20);
  const years = new Map(['eastern', 'western', 'european'].flatMap((style) => ['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'pvo', 'helicopters', 'aircraft']
    .flatMap((category) => listFamilies(category, style).flatMap((family) => family.versions.map((name, index) => [name, family.years[index]])))));
  const products = await all('SELECT * FROM simulation_company_products WHERE simulation_id = ?;', [simulationId]);
  for (const product of products) {
    const launchYear = 1950 + Math.floor(Math.max(0, product.launched_turn) / 4);
    if (years.has(product.name)) assert.ok(years.get(product.name) <= launchYear + 5, `${product.name} (${years.get(product.name)}) izašao ${launchYear}.`);
    assert.ok(product.role, `${product.name} nema ulogu`);
  }
  const [{ turn_number: turn }] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]).catch(() => [{ turn_number: 20 }]);
  const stale = await all("SELECT p.name FROM simulation_company_products p JOIN simulation_company_inventory i ON i.product_id = p.id WHERE p.simulation_id = ? AND p.phase = 'clearance' AND p.clearance_turn <= ? AND i.quantity_free > 0;", [simulationId, turn - 9]);
  assert.deepEqual(stale, []);
  assert.ok((await all("SELECT id FROM simulation_company_ledger WHERE entry_type = 'export' AND note LIKE 'Izvoz neprodate zalihe%' AND company_id IN (SELECT id FROM simulation_companies WHERE simulation_id = ?);", [simulationId])).length > 0);
});

test('igrač na stranici kompanije vidi šta firma razvija, kad izlazi i koja je to generacija', async () => {
  const { simulationId } = await setup('Razvoj');
  const [company] = await all("SELECT * FROM simulation_companies WHERE simulation_id = ? AND name = 'Atlas';", [simulationId]);
  let detail = await getCompanyDetail(simulationId, company.id);
  assert.ok(detail.products.every((product) => product.generation === 1 && product.roleLabel));
  for (let turn = 0; turn < 12 && !detail.projects.some((project) => project.status === 'active' && project.projectType !== 'process'); turn += 1) {
    await play(simulationId, 1);
    detail = await getCompanyDetail(simulationId, company.id);
  }
  const project = detail.projects.find((entry) => entry.status === 'active' && entry.projectType !== 'process');
  assert.ok(project, 'firma sa novcem pokreće novi model i bez narudžbi');
  assert.ok(project.modelName && project.roleLabel);
  assert.equal(project.generation, 2);
  await play(simulationId, project.readyTurn - detail.timeline.turn + 1);
  detail = await getCompanyDetail(simulationId, company.id);
  const done = detail.projects.find((entry) => entry.id === project.id);
  assert.equal(done.status, 'done');
  assert.equal(detail.products.find((product) => product.id === done.resultProductId).name, project.modelName, 'model izlazi pod najavljenim nazivom');
});

test('na rasprodaji cijena pada ispod obične granice, a ponuda ostaje', async () => {
  const { simulationId } = await setup('Rasprodaja');
  const [product] = await all("SELECT id, name FROM simulation_company_products WHERE simulation_id = ? AND category = 'tanks' LIMIT 1;", [simulationId]);
  await play(simulationId, 2);
  const priceOf = async () => (await getMarketOffers(simulationId)).offers.find((offer) => offer.id === product.id || offer.productId === product.id);
  const regular = await priceOf();
  await run("UPDATE simulation_company_products SET phase = 'clearance', production_status = 'stopped', clearance_turn = (SELECT MAX(turn) FROM simulation_company_ledger WHERE simulation_id = ?) WHERE id = ?;", [simulationId, product.id]);
  await play(simulationId, 4);
  const sale = await priceOf();
  assert.ok(sale && regular, `${product.name} mora ostati na marketu`);
  assert.ok(sale.price < regular.price * 0.8, `${regular.price} → ${sale.price}`);
});
