import { resolveModeCapabilities } from '../../../../shared/game/gameModes.js';
import { scenarioDefinesArmies } from '../../../../shared/game/mapScenario.js';
import { STATE_CONTROL } from '../../../../shared/game/stateControl.js';
import { resolveTreatyEndTurn } from '../../../../shared/diplomacy/index.js';
import { all, run } from '../../config/database.js';
import { findMemberRules, saveMemberRules, saveMemberStanceLock } from '../../repositories/confederation/confederationRulesRepository.js';
import { saveMemberStanceSchedule } from '../../repositories/confederation/memberStanceScheduleRepository.js';
import { scheduleStanceAt } from '../../../../shared/confederation/memberStanceSchedulePolicy.js';
import { saveArmyShares } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { ensureDiplomacySeeded } from '../../repositories/diplomacy/diplomacySeedRepository.js';
import { findTurnNumber, setRelationValue } from '../../repositories/diplomacy/relationRepository.js';
import { insertTreaty } from '../../repositories/diplomacy/treatyRepository.js';
import { bootstrapStateMilitaryAi } from '../defense/defenseAiBootstrapService.js';
import { bootstrapAiState } from '../multiplayer/aiStateBootstrap.js';
import { admitUnMember } from '../../repositories/simulationUnMembershipDecisionRepository.js';
import { createSimulationArmyRecord } from '../simulationArmyService.js';
import { createSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';
import { applyScenarioStateGoals } from '../government/nationalGoalApplyService.js';
import { applyScenarioNameSchedules } from '../stateNames/stateNameScheduleService.js';
import { applyScenarioColorSchedules } from '../stateNames/stateColorScheduleService.js';

// Pripreme partije iz sablona (REQ-SW-579) uz scenario mape (REQ-SW-606, REQ-SW-608): vojske, AI mandati,
// odnosi, sporazumi, pocetne UN clanice, nacionalni ciljevi i jednaka pocetna infrastruktura.
// Fabrike i univerziteti se ne sjemeju.

// Drzave sablona sa clanicama -> zapisi kreirane simulacije (po imenu, imena su jedinstvena).
function territoriesOf(template, simulation, index) {
  const byName = new Map(simulation.states.map((state) => [state.name, state]));
  const state = template.states[index];
  const members = (state.memberStates ?? []).map((member) => byName.get(member.name)).filter(Boolean);
  return { top: byName.get(state.name), members };
}

async function findArmyId(simulationId, name) {
  const [row] = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND name = ?;', [simulationId, name]);
  return Number(row?.id);
}

// Tacan spisak vojski iz scenarija (i prazan) sa udjelima budzeta. armyNames se ne koristi ovdje.
// Opciono personnel + unitType pravi jedinicu van Rezerve (Rezerva ostaje prazna).
async function createScenarioArmies(simulationId, state, armies) {
  const shares = [];
  for (const army of armies) {
    await createSimulationArmyRecord(simulationId, { name: army.name, stateId: state.id });
    const armyId = await findArmyId(simulationId, army.name);
    if (army.budgetSharePercent !== undefined) shares.push({ armyId, percent: army.budgetSharePercent });
    if (army.personnel != null) {
      await createSimulationArmyGroup(simulationId, armyId, {
        type: 'unit',
        name: army.name,
        unitType: army.unitType ?? 'infantry',
        personnel: army.personnel,
        parentGroupId: null
      });
    }
  }
  if (shares.length) await saveArmyShares(state.id, shares);
}

// Vojske jedne stavke sablona: scenario ima prednost za svaku drzavu koju navodi (i konfederaciju); ostale teritorije
// dobijaju podrazumijevanu vojsku samo kada je dobijaju i bez scenarija (mod sa sjedistima ili AI drzava).
async function prepareArmies(simulationId, { top, members }, scenario, needsDefault) {
  if (scenarioDefinesArmies(scenario, top.name) && members.length) await createScenarioArmies(simulationId, top, scenario.armies[top.name]);
  for (const state of members.length ? members : [top]) {
    if (scenarioDefinesArmies(scenario, state.name)) await createScenarioArmies(simulationId, state, scenario.armies[state.name]);
    else if (needsDefault) await createSimulationArmyRecord(simulationId, { name: `Vojska ${state.name}`, stateId: state.id });
  }
}

function isOwnedByPlayer(state) {
  return state?.playerId != null || state?.player_id != null;
}

// Po teritoriji (KF, republika, drzava): vojske i AI mandati (REQ-SW-612 — clanice KF mogu biti AI dok igrac vodi KF).
async function prepareStates(simulation, template, control, mode, scenario) {
  const usesSeats = resolveModeCapabilities(mode).usesSeats;
  for (let index = 0; index < template.states.length; index += 1) {
    const territories = territoriesOf(template, simulation, index);
    const all = territories.members.length ? [territories.top, ...territories.members] : [territories.top];
    const blockAi = control[index] === STATE_CONTROL.AI;
    await prepareArmies(simulation.id, territories, scenario, usesSeats || blockAi);
    for (const state of all) {
      const isAi = usesSeats ? !isOwnedByPlayer(state) : blockAi;
      if (!isAi) continue;
      if (usesSeats) await bootstrapAiState(simulation.id, state.id, { createArmy: !scenarioDefinesArmies(scenario, state.name) });
      else await bootstrapStateMilitaryAi(simulation.id, state.id, 0);
    }
  }
}

// Odnosi scenarija zamjenjuju pocetnih -10 susjeda (zato se susjedi upisuju prije), sporazumi vaze od pocetnog poteza.
async function applyScenarioDiplomacy(simulation, scenario) {
  if (!scenario.relations.length && !scenario.treaties.length) return;
  const ids = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const turn = await findTurnNumber(simulation.id);
  await ensureDiplomacySeeded(simulation.id);
  for (const relation of scenario.relations) {
    await setRelationValue(simulation.id, ids.get(relation.a), ids.get(relation.b), relation.value, turn);
  }
  for (const treaty of scenario.treaties) {
    const stateAId = ids.get(treaty.a);
    const stateBId = ids.get(treaty.b);
    const direction = treaty.terms.direction ?? 'mutual';
    const granteeStateId = treaty.kind === 'passage' && direction !== 'mutual' ? (direction === 'to_sender' ? stateAId : stateBId) : null;
    await insertTreaty(simulation.id, {
      kind: treaty.kind, stateAId, stateBId, granteeStateId, terms: treaty.terms,
      startTurn: turn, endTurn: resolveTreatyEndTurn(treaty.kind, turn, treaty.terms)
    });
  }
}

// Jednaka infrastruktura svih gradova; fabrike i univerziteti se ne dodaju pri startu (ostaju prazni).
async function applyStartingEconomy(simulationId, scenario) {
  if (scenario.startingInfrastructure === undefined || scenario.startingInfrastructure === null) return;
  await run(
    'UPDATE simulation_cities SET infrastructure = ? WHERE simulation_id = ?;',
    [scenario.startingInfrastructure, simulationId]
  );
}

// Pravila konfederacije po republici iz scenarija (REQ-SW-611); upisuju se posle vojski scenarija.
// Raspored stava (REQ-SW-670): pocetni stav = cilj raspona aktivnog u godini starta.
async function applyScenarioConfederationRules(simulation, scenario) {
  const ids = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const startYear = Number(simulation.startYear ?? simulation.currentYear);
  for (const [name, rules] of Object.entries(scenario.confederationRules ?? {})) {
    const memberId = ids.get(name);
    const membership = memberId ? await findMemberRules(simulation.id, memberId) : null;
    if (!membership) continue;
    const { stanceSchedule = [], stanceLocked = false, ...plainRules } = rules;
    const stance = scheduleStanceAt(plainRules, stanceSchedule, startYear);
    await saveMemberRules(simulation.id, membership.confederationStateId, memberId, { ...plainRules, ...stance });
    await saveMemberStanceSchedule(simulation.id, memberId, stanceLocked ? [] : stanceSchedule);
    await saveMemberStanceLock(simulation.id, memberId, stanceLocked);
  }
}

// Pocetne UN clanice iz scenarija (REQ-SW-646); entiteti KF se ne stavljaju ako nije navedeno.
async function applyScenarioUnMembers(simulation, scenario) {
  const names = scenario.unMembers ?? [];
  if (!names.length) return;
  const ids = new Map(simulation.states.map((state) => [state.name, Number(state.id)]));
  const [timeline] = await all(
    'SELECT current_year, current_month, start_year FROM simulations WHERE id = ?;',
    [simulation.id]
  );
  const timelineRow = {
    current_year: Number(timeline?.current_year ?? timeline?.start_year ?? 0),
    current_month: Number(timeline?.current_month ?? 1)
  };
  for (const name of names) {
    const stateId = ids.get(name);
    if (stateId) await admitUnMember(simulation.id, stateId, timelineRow);
  }
}

async function applyTemplateScenario(simulation, template, control, mode, scenario) {
  await prepareStates(simulation, template, control, mode, scenario);
  await applyScenarioConfederationRules(simulation, scenario);
  await applyScenarioUnMembers(simulation, scenario);
  await applyScenarioDiplomacy(simulation, scenario);
  await applyStartingEconomy(simulation.id, scenario);
  await applyScenarioStateGoals(simulation, scenario);
  await applyScenarioNameSchedules(simulation, scenario);
  await applyScenarioColorSchedules(simulation, scenario);
}

export { applyScenarioConfederationRules, applyScenarioDiplomacy, applyTemplateScenario, prepareStates };
