import { resolveGdpPerCapita } from '../../../../shared/economy/index.js';
import { all } from '../../config/database.js';
import { listActiveTreaties } from '../../repositories/diplomacy/treatyRepository.js';
import { listDiplomacyStates } from '../../repositories/diplomacy/diplomacyAccessRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';
import { findSimulationById } from '../../repositories/simulationRepository.js';

// Javna snaga drzave (REQ-SW-1391): isti podaci koje svi igraci vide u Svijetu i Statistici. Podatak koji nije
// javan ili jos ne postoji je null, nikad 0, pa prikaz pise "nije poznato".
const known = (value) => (value === null || value === undefined ? null : Number(value));

// Prihod i nezaposlenost postoje tek za zavrsen potez.
async function loadClosedTurnRows(simulationId) {
  const rows = await all(
    `SELECT s.state_id, s.turn_number, s.income, s.population, s.unemployment_percent,
       CASE WHEN o.is_confederation = 1 THEN s.gdp ELSE COALESCE(s.gdp, s.income) END AS gdp
     FROM simulation_state_turn_stats s INNER JOIN simulation_states o ON o.id = s.state_id
     WHERE s.simulation_id = ? AND s.turn_number = (
       SELECT MAX(t.turn_number) FROM simulation_state_turn_stats t INNER JOIN simulations g ON g.id = t.simulation_id
       WHERE t.simulation_id = ? AND t.turn_number < g.turn_number);`,
    [simulationId, simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), row]));
}

function listAgreements(stateId, treaties, names) {
  const own = treaties.filter((treaty) => treaty.stateAId === stateId || treaty.stateBId === stateId);
  return own.map((treaty) => {
    const partnerId = treaty.stateAId === stateId ? treaty.stateBId : treaty.stateAId;
    return { id: treaty.id, kind: treaty.kind, partnerId, partnerName: names.get(partnerId) ?? null, endTurn: treaty.endTurn };
  }).filter((treaty) => treaty.partnerName);
}

function presentProfile(state, { closed, treaties, wars, names }) {
  const agreements = listAgreements(state.id, treaties, names);
  const income = known(closed?.income);
  return {
    stateId: state.id,
    name: state.name,
    color: state.color ?? null,
    isConfederation: state.isConfederation,
    confederationId: state.confederationId ?? null,
    points: known(state.points),
    soldiers: known(state.activeSoldierCount),
    tanks: known(state.tankCount),
    armored: known(state.armoredVehicleCount),
    artillery: known(state.artilleryCount),
    airDefense: known(state.pvoCount),
    airplanes: known(state.airplaneCount),
    helicopters: known(state.helicopterCount),
    population: known(state.population),
    territoryKm2: known(state.territoryKm2),
    budget: known(state.startingBudgetEur),
    income,
    gdpPerCapita: closed ? known(resolveGdpPerCapita(closed.gdp, closed.population)) : null,
    unemploymentPercent: known(closed?.unemployment_percent),
    closedTurn: closed ? Number(closed.turn_number) : null,
    allies: agreements.filter((entry) => entry.kind === 'alliance').map((entry) => ({ stateId: entry.partnerId, name: entry.partnerName })),
    agreements,
    wars: wars.filter((war) => war.sides.A.includes(state.id) || war.sides.B.includes(state.id)).map((war) => ({ warId: war.warId, name: war.name }))
  };
}

// Bez spiska država vraća sve države partije.
async function loadStateProfiles(simulationId, stateIds = null) {
  const [simulation, closed, treaties, wars, states] = await Promise.all([
    findSimulationById(simulationId),
    loadClosedTurnRows(simulationId),
    listActiveTreaties(simulationId),
    listActiveWarSides(simulationId),
    listDiplomacyStates(simulationId)
  ]);
  const names = new Map(states.map((state) => [state.id, state.name]));
  const wanted = stateIds ? new Set(stateIds.map(Number)) : null;
  return new Map((simulation?.states ?? [])
    .filter((state) => (!wanted || wanted.has(Number(state.id))) && names.has(Number(state.id)))
    .map((state) => [Number(state.id), presentProfile({ ...state, id: Number(state.id) }, { closed: closed.get(Number(state.id)), treaties, wars, names })]));
}

export { loadStateProfiles };
