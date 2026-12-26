import { all, buildWarScenario, createArmyWithUnit, strongTank, weakTank } from './warBattleTestHarness.js';

// Zajednicki scenario UN kontingenta za testove mandata (REQ-SW-126, REQ-SW-782, REQ-SW-783).
const peacekeeperTank = { name: 'UN tenk', category: 'tanks', attack: 60, defense: 50, health: 100, quantity: 4 };

async function findUnStateId(simulationId) {
  const [row] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 1;', [simulationId]);
  return Number(row.id);
}

async function buildUnScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const unStateId = await findUnStateId(scenario.simulationId);
  const firstUnForce = await createArmyWithUnit(scenario.simulationId, unStateId, 'UN mirovne snage', 'Plavi slemovi', [
    peacekeeperTank
  ]);
  const secondUnForce = await createArmyWithUnit(scenario.simulationId, unStateId, 'UN rezerva', 'Drugi kontingent', [
    peacekeeperTank
  ]);
  const { createUnMembershipRequestRecord } = await import('../../src/services/simulationUnService.js');
  await createUnMembershipRequestRecord(scenario.simulationId, { stateId: scenario.attackerStateId });

  return { ...scenario, unStateId, firstUnForce, secondUnForce };
}

// UN ima jednu clanicu, pa glas predlagaca odmah usvaja rezoluciju.
async function proposeUnResolution(scenario, payload) {
  const { createUnResolutionRecord } = await import('../../src/services/simulationUnService.js');
  await createUnResolutionRecord(scenario.simulationId, {
    title: 'Mandat UN',
    description: 'UN vojske podrzavaju stranu rata.',
    proposerStateId: scenario.attackerStateId,
    ...payload
  });
  const [row] = await all('SELECT id, status, is_revoked FROM simulation_un_resolutions ORDER BY id DESC LIMIT 1;');
  return row;
}

function grantUnMandate(scenario, side, missionMode = 'defend_only') {
  return proposeUnResolution(scenario, { warMandate: { warId: scenario.warId, side, missionMode } });
}

// Teska povreda (REQ-SW-782): branilac je ovim ratom prekrsio pakt sa napadacem, pa je napadacki mandat dozvoljen.
async function recordPactBreach(scenario, violatorId, victimId) {
  const { run } = await import('../../src/config/database.js');
  const [war] = await all('SELECT start_turn_number AS turn FROM simulation_wars WHERE id = ?;', [scenario.warId]);
  await run(
    `INSERT INTO simulation_relation_events (simulation_id, turn_number, state_a_id, state_b_id, kind, note, ref_key)
     VALUES (?, ?, ?, ?, 'treaty_broken', 'Pakt o nenapadanju prekrsen objavom rata', ?);`,
    [scenario.simulationId, war.turn, violatorId, victimId, `treaty_broken:test:${scenario.warId}`]
  );
}

async function grantOffensiveMandate(scenario) {
  await recordPactBreach(scenario, scenario.defenderStateId, scenario.attackerStateId);
  return grantUnMandate(scenario, 'A', 'full_support');
}

async function lastBattleId() {
  return (await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1;'))[0].id;
}

export { buildUnScenario, proposeUnResolution, grantUnMandate, grantOffensiveMandate, recordPactBreach, lastBattleId };
