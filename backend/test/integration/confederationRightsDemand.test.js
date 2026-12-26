import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  decideRightsDemand,
  isRightsDemandPulse,
  planMemberRightsDemand
} from '../../../shared/confederation/rightsDemandPolicy.js';

// Dvogodisnji zahtjev AI republike premijeru KF (REQ-SW-614).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-rights-demand-')), 'rd.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyCabinetTurns } = await import('../../src/services/cabinet/cabinetTurnService.js');
const { answerPendingDecision, getOpenPendingDecisionsForSimulation } = await import('../../src/services/government/pendingDecisionService.js');
const { saveMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
test.after(() => server.close());

test('puls: januar svake godine poslije starta (REQ-SW-851)', () => {
  assert.equal(isRightsDemandPulse({ startYear: 1960, currentYear: 1960, currentMonth: 1 }), false);
  assert.equal(isRightsDemandPulse({ startYear: 1960, currentYear: 1961, currentMonth: 1 }), true);
  assert.equal(isRightsDemandPulse({ startYear: 1960, currentYear: 1962, currentMonth: 1 }), true);
  assert.equal(isRightsDemandPulse({ startYear: 1960, currentYear: 1962, currentMonth: 4 }), false);
  assert.equal(isRightsDemandPulse({ startYear: 1960, currentYear: 1964, currentMonth: 1 }), true);
});

test('plan: agresivnost zavisi od odnosa i postojecih prava', () => {
  const hard = planMemberRightsDemand({
    membership: { name: 'Srbija', contributionPercent: 70, confederationId: 1, relation: -25 },
    rules: { unAllowed: false, armyAllowed: false, armyLimit: null },
    desiredContributionPercent: 10
  });
  assert.equal(hard.action, 'rights_demand');
  // REQ-SW-851: ostar zahtjev trazi najvise 5 p.p. nizi doprinos po pregovoru.
  assert.equal(hard.request.contributionPercent, 65);
  // Odnos -25 < 95: ne trazi UN (REQ-SW-667); uz budzet i zelju 40% ne trazi novu vojsku, ali trazi univerzitete.
  assert.equal(hard.request.rules.unAllowed, false);
  assert.equal(hard.request.rules.armyAllowed, false);
  assert.equal(hard.request.rules.universityControl, 'autonomous');

  const hardSeparatist = planMemberRightsDemand({
    membership: { name: 'Srbija', contributionPercent: 70, relation: -25 },
    rules: { unAllowed: false, armyAllowed: false, armyLimit: null, independenceDesire: 60, universityControl: 'federal' },
    desiredContributionPercent: 10
  });
  assert.equal(hardSeparatist.request.rules.armyAllowed, true);
  assert.equal(hardSeparatist.request.rules.universityControl, 'guided');

  const hardNearUn = planMemberRightsDemand({
    membership: { name: 'Srbija', contributionPercent: 10, relation: 96 },
    rules: { unAllowed: false, armyAllowed: true, armyLimit: null },
    desiredContributionPercent: 10
  });
  assert.equal(hardNearUn.request.rules.unAllowed, true);

  const soft = planMemberRightsDemand({
    membership: { name: 'Srbija', contributionPercent: 70, relation: 55 },
    rules: { unAllowed: false, armyAllowed: true, armyLimit: 100 },
    desiredContributionPercent: 10
  });
  assert.equal(soft.action, 'rights_demand');
  assert.equal(soft.request.contributionPercent, 66);
  assert.equal(soft.request.rules.armyLimit, null);
  assert.equal(soft.request.rules.unAllowed, false);
  assert.equal(soft.request.rules.armyAllowed, true);

  // REQ-SW-745: prosjecna clanica dobija budzet tek uz dobar odnos (dobra volja KF).
  // Ostvariv zahtjev (REQ-SW-851): 4 p.p., da ustupak KF ne bude manji od pola trazenog (REQ-SW-833).
  const budget = { request: { contributionPercent: 91 }, currentContribution: 95 };
  assert.equal(decideRightsDemand({ relation: 60, ...budget }, { confederationRelation: 50 }).accept, true);
  assert.equal(decideRightsDemand({ relation: 10, ...budget }, { confederationRelation: 50 }).accept, false);
  assert.equal(
    decideRightsDemand(
      { relation: 60, request: { rules: { unAllowed: true } } },
      { confederationRelation: 50 }
    ).accept,
    false
  );
  assert.equal(
    decideRightsDemand(
      { relation: 96, request: { rules: { unAllowed: true } }, memberStances: [{ powerFocus: 'republic' }] },
      { confederationRelation: 50 }
    ).accept,
    true
  );
  // Opstanak: ne odbij ako bi odnos pao ispod leaveRelation.
  const survival = decideRightsDemand({
    relation: -16,
    // Ostvariv zahtjev (REQ-SW-851 / REQ-SW-833): 4 p.p. i UN; KF daje budzet, UN ne.
    request: { contributionPercent: 91, rules: { unAllowed: true, armyAllowed: false } },
    memberIndependenceDesire: 40,
    leaveRelation: -20,
    currentContribution: 95
  }, { confederationRelation: 50 });
  assert.equal(survival.accept, true);
  assert.match(survival.reason, /opstanak/);
  assert.equal(survival.counter?.rules?.unAllowed, false);
});

test('SP: AI republika na pulsu salje zahtjev; premijer prihvati (i kontra doprinos)', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const simulationId = Number(simulation.id);
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));
  const serbiaId = Number(byName['NR Srbija'].id);
  const fnrId = Number(byName['FNR Jugoslavija'].id);
  const playerId = simulation.players[0].id;

  await saveMemberRules(simulationId, fnrId, serbiaId, { unAllowed: false, armyAllowed: true, armyLimit: 1 });
  await run('UPDATE simulations SET current_year = 1962, current_month = 1 WHERE id = ?;', [simulationId]);
  await applyCabinetTurns(simulationId, 'foreign');

  const open = await getOpenPendingDecisionsForSimulation(simulationId, { player: { id: playerId } });
  const demand = open.pending.find((entry) => entry.kind === 'confederation_rights_demand'
    && Number(entry.payload.memberId) === serbiaId);
  assert.ok(demand, JSON.stringify(open.pending.map((entry) => entry.kind)));
  assert.equal(Number(demand.stateId), fnrId);
  // REQ-SW-851: najvise 5 p.p. nize od trenutnog doprinosa.
  const current = Number(demand.payload.currentContributionPercent);
  assert.ok(Number(demand.payload.contributionPercent) >= current - 5);
  assert.ok(Number(demand.payload.contributionPercent) < current);

  await answerPendingDecision(simulationId, fnrId, demand.id, 'confirm', 'Premijer prihvata uz kontra.', {
    contributionPercent: 25
  });

  const [member] = await all(
    `SELECT contribution_percent, un_allowed, army_limit FROM simulation_confederation_members
      WHERE simulation_id = ? AND member_state_id = ?;`,
    [simulationId, serbiaId]
  );
  assert.equal(Number(member.contribution_percent), 25);
  assert.equal(member.army_limit, null);
});

test('odbijanje zahtjeva ne mijenja doprinos, ali pogorsava odnos', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const simulationId = Number(simulation.id);
  const byName = Object.fromEntries(simulation.states.map((state) => [state.name, state]));
  const croatiaId = Number(byName['NR Hrvatska'].id);
  const fnrId = Number(byName['FNR Jugoslavija'].id);

  await run('UPDATE simulations SET current_year = 1962, current_month = 1 WHERE id = ?;', [simulationId]);
  await applyCabinetTurns(simulationId, 'foreign');
  const open = await getOpenPendingDecisionsForSimulation(simulationId, { player: { id: simulation.players[0].id } });
  const demand = open.pending.find((entry) => entry.kind === 'confederation_rights_demand'
    && Number(entry.payload.memberId) === croatiaId);
  assert.ok(demand);
  const before = Number((await all(
    'SELECT contribution_percent FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
    [simulationId, croatiaId]
  ))[0].contribution_percent);

  await answerPendingDecision(simulationId, fnrId, demand.id, 'reject', 'Premijer odbija.');
  const after = Number((await all(
    'SELECT contribution_percent FROM simulation_confederation_members WHERE simulation_id = ? AND member_state_id = ?;',
    [simulationId, croatiaId]
  ))[0].contribution_percent);
  assert.equal(after, before);

  const [relation] = await all(
    `SELECT value FROM simulation_relations
      WHERE simulation_id = ? AND ((state_a_id = ? AND state_b_id = ?) OR (state_a_id = ? AND state_b_id = ?));`,
    [simulationId, fnrId, croatiaId, croatiaId, fnrId]
  );
  assert.ok(relation, 'odnos KF–clanica mora postojati posle odbijanja');
  assert.ok(Number(relation.value) <= -6);
});
