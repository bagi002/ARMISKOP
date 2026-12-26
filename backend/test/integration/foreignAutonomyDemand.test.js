import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRightsAnswerDetail, decideRightsDemand, planMemberRightsDemand } from '../../../shared/confederation/index.js';
import { CONFEDERATION_POLICY } from '../../../shared/confederation/confederationPolicy.js';

// REQ-SW-931 (Issue #393): clanica trazi visi nivo autonomije u spoljnim poslovima kroz zahtjev za prava.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-autonomy-demand-')), 'ad.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { answerPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { openPlayerRightsProposal } = await import('../../src/services/confederation/rightsProposePulse.js');
const { decideRightsDemandConsent } = await import('../../src/services/foreign/foreignRightsDemandConsent.js');
const { findLatestRightsDemand } = await import('../../src/repositories/confederation/rightsAnswerRepository.js');
const { findMemberRules, saveMemberRules, saveMemberStance } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { createDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');

await initializeDatabase();

const RULES = { unAllowed: false, armyAllowed: true, armyLimit: null, universityControl: 'autonomous', foreignAutonomy: 'limited' };
const STRONG = { relation: 0, memberStrength: 95, memberIndependenceDesire: 83, memberPowerBias: -30, currentContribution: 80 };
const WEAK = { relation: 0, memberStrength: 10, memberIndependenceDesire: 20, memberPowerBias: 0, currentContribution: 80 };

function decide(member, asked, currentRules = RULES, policy = CONFEDERATION_POLICY.central) {
  return decideRightsDemand({ ...member, currentRules, policy, request: { rules: { ...currentRules, foreignAutonomy: asked } } });
}

test('AI KF: snazna clanica dobija najvise jedan nivo, slaba odbijanje i bez tolerancije malog zahtjeva', () => {
  const granted = decide(STRONG, 'full');
  assert.equal(granted.accept, true, granted.reason);
  assert.equal(granted.counter.rules.foreignAutonomy, 'full');
  assert.equal(decide(STRONG, 'full', { ...RULES, foreignAutonomy: 'none' }).counter.rules.foreignAutonomy, 'limited');
  assert.equal(decide(WEAK, 'full').accept, false);
  assert.equal(decide(WEAK, 'full', RULES, CONFEDERATION_POLICY.broad).accept, false);
  // Netrazen nivo se ne dira.
  const { foreignAutonomy, ...silent } = RULES;
  const other = decideRightsDemand({ ...STRONG, currentRules: { ...RULES, foreignAutonomy: 'full' }, request: { contributionPercent: 78, rules: silent } });
  assert.equal(other.accept, true, other.reason);
  assert.equal(other.counter.rules.foreignAutonomy, undefined);
});

test('AI clanica: trazi sljedeci nivo od zelje 50%, ne poslije odbijanja, ne uz novu vojsku ni kao lojalna', () => {
  const ask = (rules, extra = {}) => planMemberRightsDemand({
    membership: { name: 'Srbija', contributionPercent: 70, relation: 0 }, rules: { ...RULES, powerBias: -10, ...rules },
    desiredContributionPercent: 60, ...extra
  }).request?.rules?.foreignAutonomy;
  assert.equal(ask({ independenceDesire: 60 }), 'full');
  assert.equal(ask({ independenceDesire: 60, foreignAutonomy: 'none' }), 'limited');
  assert.equal(ask({ independenceDesire: 60, foreignAutonomy: 'full' }), undefined);
  assert.equal(ask({ independenceDesire: 40 }), undefined);
  assert.equal(ask({ independenceDesire: 60 }, { previousRejected: true }), undefined);
  assert.equal(ask({ independenceDesire: 60, armyAllowed: false }), undefined);
  assert.equal(ask({ independenceDesire: 60, powerBias: 40 }), undefined);
});

test('odgovor KF prikazuje nivo prije i poslije', () => {
  const before = { ...RULES, contributionPercent: 50 };
  const detail = buildRightsAnswerDetail({
    outcome: 'confirmed', request: { rules: { foreignAutonomy: 'full' } }, before, after: { ...before, foreignAutonomy: 'full' }
  });
  assert.deepEqual(detail.granted, [{ label: 'Spoljni poslovi', from: 'Ograničena (trgovina i nenapadanje)', to: 'Puna autonomija' }]);
});

async function sendDemand(kfAnswer) {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const [serbia, kf, bulgaria] = ['NR Srbija', 'FNR Jugoslavija', 'NR Bugarska'].map(stateId);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [simulation.players[0].id, serbia]);
  await saveMemberRules(id, kf, serbia, { ...RULES });
  await saveMemberStance(id, serbia, { powerBias: -30, independenceDesire: 85 });
  await run('UPDATE simulations SET current_year = 1962, current_month = 1 WHERE id = ?;', [id]);
  const draft = await openPlayerRightsProposal(id, serbia);
  await answerPendingDecision(id, serbia, draft.id, 'confirm', null, { rules: { ...RULES, foreignAutonomy: 'full' } });
  const [demand] = await all(
    "SELECT * FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'confederation_rights_demand';", [id]
  );
  const payload = JSON.parse(demand.payload_json);
  assert.equal(payload.rules.foreignAutonomy, 'full');
  assert.match(demand.summary, /puna spoljna autonomija/);
  const extras = await kfAnswer({ id, kf, payload });
  await answerPendingDecision(id, kf, demand.id, extras ? 'confirm' : 'reject', null, extras ?? {});
  const alliance = () => createDiplomacyOffer(id, { fromStateId: serbia, toStateId: bulgaria, kind: 'alliance', terms: {} });
  return { rules: await findMemberRules(id, serbia), latest: await findLatestRightsDemand(id, kf, serbia), alliance };
}

test('igrac-clanica -> igrac KF: prihvat upisuje nivo i otkljucava savez', async () => {
  const { rules, latest, alliance } = await sendDemand(() => ({}));
  assert.equal(latest.status, 'confirmed');
  assert.equal(rules.foreignAutonomy, 'full');
  // Prosireno pravo: odnos KF-clanica raste (REQ-SW-745).
  assert.match(latest.note, /Odnos KF–članica \+/);
  assert.ok(await alliance());
});

test('igrac-clanica -> odbijanje KF: ostaje limited i savez je zabranjen', async () => {
  const { rules, latest, alliance } = await sendDemand(() => null);
  assert.equal(latest.status, 'rejected');
  assert.equal(rules.foreignAutonomy, 'limited');
  await assert.rejects(alliance(), /ne dozvoljava republici/);
});

test('igrac-clanica -> AI KF: odluka iz baze daje visi nivo i primjenjuje se', async () => {
  const { rules } = await sendDemand(async ({ id, kf, payload }) => {
    const verdict = await decideRightsDemandConsent(id, { stateId: kf, payload: { ...payload, contributionPercent: null } }, {}, () => -30);
    assert.equal(verdict.accept, true, verdict.reason);
    return verdict.counter;
  });
  assert.equal(rules.foreignAutonomy, 'full');
});
