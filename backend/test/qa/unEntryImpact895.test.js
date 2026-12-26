import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { all, buildWarScenario, createState, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

// REQ-SW-1412 (Issue #895): posljedica rezolucije se računa iz odredbi, istim pravilima kojima se UN mjere sprovode.
const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
const { getSimulationUnSnapshot } = await import('../../src/repositories/simulationUnReadRepository.js');
const frontend = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/utils/${path}`, import.meta.url)));
const { describeAdmissionImpact, describeResolutionImpact } = frontend('unImpactUi.js');
const { describeLastingMeasures } = frontend('unObligationsUi.js');

async function unScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const third = await createState(scenario.simulationId, 'Treca', 500);
  const outsider = await createState(scenario.simulationId, 'Vanjska', 500);
  for (const stateId of [scenario.attackerStateId, scenario.defenderStateId, third]) {
    await run('INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);', [scenario.simulationId, stateId]);
  }
  return { id: scenario.simulationId, warId: scenario.warId, mine: scenario.attackerStateId, other: scenario.defenderStateId, third, outsider };
}

async function propose(game, payload) {
  await createUnResolutionRecord(game.id, { title: 'Rezolucija', description: 'Slobodan tekst: taksa će pasti!', proposerStateId: game.mine, ...payload });
  const [row] = await all('SELECT id FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;', [game.id]);
  return Number(row.id);
}
const adopt = async (game, payload) => {
  const id = await propose(game, payload);
  await voteUnResolutionRecord(game.id, id, { voterStateId: game.other, vote: 'yes' });
  return id;
};
async function impactOf(game, id, stateId) {
  const organization = await getSimulationUnSnapshot(game.id);
  return describeResolutionImpact(organization.resolutions.find((entry) => entry.id === id), organization, stateId).map(({ tone, text }) => `${tone}: ${text}`);
}

test('taksa: izmjena mijenja staru stopu, a ne sabira se sa njom, i ukidanje je vraća na nulu', async () => {
  const game = await unScenario();
  const old = await adopt(game, { rules: [{ kind: 'restriction', type: 'un_tax', amount: 2 }] });
  const extra = await propose(game, { rules: [{ kind: 'restriction', type: 'un_tax', amount: 1 }] });
  assert.match((await impactOf(game, extra, game.mine))[0], /^bad: UN taksa raste sa 2% na 3%/, 'nova rezolucija se sabira');
  const amendment = await propose(game, { resolutionKind: 'amendment', supersedesResolutionIds: [old], rules: [{ kind: 'restriction', type: 'un_tax', amount: 1 }] });
  assert.match((await impactOf(game, amendment, game.mine))[0], /^good: UN taksa pada sa 2% na 1%/);

  await voteUnResolutionRecord(game.id, amendment, { voterStateId: game.other, vote: 'yes' });
  const { complianceBoard } = await getSimulationUnSnapshot(game.id);
  assert.equal(complianceBoard.find(({ stateId }) => stateId === game.mine).unTaxPercent, 1, 'stvarni ishod je isti kao najava');
});

test('ciljano pravilo pogađa samo navedenu članicu, a prag kaže da li bi odmah bio prekršen', async () => {
  const game = await unScenario();
  const id = await propose(game, { rules: [
    { kind: 'limit', type: 'army_points_limit', amount: 1 },
    { kind: 'restriction', type: 'category_embargo', category: 'tanks', targetScope: 'state', targetStateId: game.third },
    { kind: 'sanction', type: 'budget_fine', amount: 70 }
  ] });
  const mine = await impactOf(game, id, game.mine);
  assert.ok(mine.some((line) => /^bad: Najviše 1 poena vojske: sada [\d.]+, odmah bi bio prekršaj/.test(line)), mine.join(' | '));
  assert.ok(mine.includes('bad: Kazna od 70 EUR po potezu'));
  const third = await impactOf(game, id, game.third);
  assert.ok(third.some((line) => /Zabranjena kupovina: Tenkovi/.test(line)), third.join(' | '));
  assert.ok(third.some((line) => /ispunjeno/.test(line)) && !third.some((line) => /Kazna/.test(line)));
  assert.ok(!mine.some((line) => /Zabranjena kupovina/.test(line)));
});

test('mjere: pomoć i zabrana važe samo za navedene, a na snazi su vidljive kao obaveza', async () => {
  const game = await unScenario();
  const measures = [
    { measureType: 'economic_aid', stateIds: [game.third], amountPerState: 400, installmentCount: 2 },
    { measureType: 'financial_sanctions', stateIds: [game.mine] }
  ];
  const id = await propose(game, { measures });
  assert.deepEqual(await impactOf(game, id, game.third), ['good: Dobijamo 400 EUR pomoći u 2 rata']);
  assert.deepEqual(await impactOf(game, id, game.mine), ['bad: Ne možemo slati ni primati transfere i kredite']);
  assert.deepEqual(await impactOf(game, id, game.other), ['neutral: Ne mijenja ništa za našu državu']);
  await voteUnResolutionRecord(game.id, id, { voterStateId: game.other, vote: 'yes' });
  const organization = await getSimulationUnSnapshot(game.id);
  assert.deepEqual(describeLastingMeasures(organization, game.mine).map(({ text }) => text), ['Ne smijemo slati ni primati transfere i kredite']);
  assert.deepEqual(describeLastingMeasures(organization, game.other), []);
  assert.equal(organization.resolutions.find((entry) => entry.id === id).memberImpacts, undefined, 'zaključena odluka nema najavu');
  assert.ok(organization.nonMemberStates.every((state) => state.admissionDenial === null));
});

test('prijem članice pokazuje novi prag glasova', () => {
  assert.match(describeAdmissionImpact(3)[0].text, /trebaće 3 glasova ZA umjesto 2|i dalje treba/);
});
