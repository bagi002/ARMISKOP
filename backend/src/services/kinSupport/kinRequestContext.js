import { relationPair } from '../../../../shared/diplomacy/index.js';
import { KIN_REQUEST_FATIGUE_TURNS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { loadIndependenceWarRules } from '../../repositories/independenceWar/independenceWarRulesRepository.js';
import { findActiveTreaty } from '../../repositories/diplomacy/treatyRepository.js';
import { listRelationRows } from '../../repositories/diplomacy/relationRepository.js';
import { listMovementRequestsSince } from '../../repositories/nationality/kinRequestRepository.js';
import { loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadPotBalances } from '../../repositories/simulationStateBudgetPotRepository.js';
import { listUprisingStates } from '../../repositories/simulationUprisingRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadDiplomacyRestrictions } from '../diplomacy/diplomacyRestrictionService.js';
import { loadUprisingContext } from '../simulationUprisingService.js';

const CIVIL_POTS = Object.freeze(['education', 'industry', 'infrastructure']);

// Aktivni ratovi drzave: strana i aktivni ucesnici (za zahtjev "udji u nas rat").
async function listActiveWarsOf(simulationId, stateId) {
  const rows = await all(
    `SELECT w.id AS war_id, w.name, p.state_id, p.side, mine.side AS my_side
     FROM simulation_wars w
     INNER JOIN simulation_war_participants mine ON mine.war_id = w.id AND mine.state_id = ? AND mine.status = 'active'
     INNER JOIN simulation_war_participants p ON p.war_id = w.id AND p.status = 'active' AND p.state_id IS NOT NULL
     WHERE w.simulation_id = ? AND w.status = 'active' ORDER BY w.id;`,
    [stateId, simulationId]
  );
  const wars = new Map();
  rows.forEach((row) => {
    const id = Number(row.war_id);
    if (!wars.has(id)) wars.set(id, { warId: id, name: row.name, side: row.my_side, allies: [], enemies: [] });
    (row.side === row.my_side ? wars.get(id).allies : wars.get(id).enemies).push(Number(row.state_id));
  });
  return [...wars.values()];
}

function isForeignTo(rules, warId, stateId) {
  const rule = rules?.get(Number(warId));
  return Boolean(rule) && !rule.allowed.has(Number(stateId));
}

// Zajednicki podaci za sve stvorene drzave jednog sponzora.
async function loadKinRequestWorld(simulationId, sponsor) {
  const relations = new Map((await listRelationRows(simulationId)).map((row) => [`${row.stateAId}:${row.stateBId}`, Number(row.value) || 0]));
  const relationOf = (left, right) => {
    const [a, b] = relationPair(left, right);
    return relations.get(`${a}:${b}`) ?? 0;
  };
  const points = await loadLatestArmyPoints(simulationId);
  return {
    simulationId,
    sponsor,
    turnNumber: await findSimulationTurnNumber(simulationId),
    relationOf,
    pointsOf: (id) => points.get(Number(id)) ?? 0,
    sponsorWars: await listActiveWarsOf(simulationId, sponsor.id),
    diplomacyDenial: (await loadDiplomacyRestrictions(simulationId)).denial,
    independenceWarRules: await loadIndependenceWarRules(simulationId),
    states: (await listUprisingStates(simulationId)).filter((state) => !state.isUnEntity)
  };
}

// Sve sto treba za ocjenu zahtjeva jednoj stvorenoj drzavi.
async function loadMovementRequestState(world, movement) {
  const { simulationId, sponsor } = world;
  const uprising = await loadUprisingContext(simulationId, movement.id);
  const movementWars = await listActiveWarsOf(simulationId, movement.id);
  const pots = (await loadPotBalances(movement.id)) ?? {};
  const recent = await listMovementRequestsSince(simulationId, movement.id, world.turnNumber - KIN_REQUEST_FATIGUE_TURNS + 1);
  const inWar = new Set(movementWars.map((war) => war.warId));
  return {
    movement,
    relation: world.relationOf(sponsor.id, movement.id),
    recentRequests: recent.length,
    requestedThisTurn: new Set(recent.filter((entry) => entry.turnNumber === world.turnNumber).map((entry) => entry.kind)),
    uprisingBlocker: uprising.blocker ?? (uprising.targets.length ? null : 'Nema grada sa dovoljno sunarodnika za ustanak.'),
    uprisingTargets: uprising.targets.map((target) => ({ stateId: target.stateId, name: target.name, cities: target.cities.length })),
    // U rat za nezavisnost/ustanak treca drzava ne ulazi (REQ-SW-905), pa se ne nudi.
    wars: world.sponsorWars.filter((war) => !inWar.has(war.warId) && !war.enemies.includes(movement.id)
      && !isForeignTo(world.independenceWarRules, war.warId, movement.id)),
    // Protiv neprijatelja iz takvog rata ne moze ni zasebnim ratom: zaobislo bi REQ-SW-905 (REQ-SW-932).
    foreignWarEnemyIds: new Set(world.sponsorWars
      .filter((war) => isForeignTo(world.independenceWarRules, war.warId, movement.id)).flatMap((war) => war.enemies)),
    enemyIds: new Set(movementWars.flatMap((war) => war.enemies)),
    atWar: movementWars.length > 0,
    civilBalance: CIVIL_POTS.reduce((sum, key) => sum + Math.max(0, Number(pots[key]) || 0), 0),
    hasAlliance: Boolean(await findActiveTreaty(simulationId, 'alliance', sponsor.id, movement.id)),
    // Isto pravilo kao za svaku ponudu (REQ-SW-1540): savez koji server ne dozvoljava se ne trazi.
    allianceBlocker: world.diplomacyDenial('alliance', movement.id, sponsor.id)
  };
}

// Kontekst odluke za izabrani zahtjev; target = drzava (ustanak, stav), war = rat sponzora.
function buildDecisionContext(world, state, kind, { targetStateId = null, war = null } = {}) {
  const context = {
    relation: state.relation,
    isExile: state.movement.isExile,
    recentRequests: state.recentRequests,
    atWar: state.atWar,
    civilBalance: state.civilBalance,
    ownPoints: world.pointsOf(state.movement.id)
  };
  if (kind === 'uprising') context.enemyPoints = world.pointsOf(targetStateId);
  if (kind === 'join_war' && war) context.enemyPoints = war.enemies.reduce((sum, id) => sum + world.pointsOf(id), 0);
  if (kind === 'declare_war') context.war = state.declareWar?.targets.get(targetStateId);
  if (kind === 'stance_hostile' || kind === 'stance_friendly') {
    context.thirdRelation = world.relationOf(state.movement.id, targetStateId);
    context.atWarWithThird = state.enemyIds.has(Number(targetStateId));
    context.thirdIsHost = Number(state.movement.hostStateId) === Number(targetStateId);
  }
  return context;
}

export { CIVIL_POTS, buildDecisionContext, loadKinRequestWorld, loadMovementRequestState };
