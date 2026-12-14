import { all } from '../config/database.js';
import { findPerk, resolvePerkProgress } from '../../../shared/government/index.js';
import { listSimulationGovernmentPosts } from './simulationGovernmentRepository.js';
import { listActiveUnMeasures } from './simulationUnMeasureRepository.js';

// Politicko stanje sveta za snimak hronike: konfederacije, dugovi, reparacije, UN sankcije, nacionalnosti gradova (REQ-SW-283).
const SANCTION_TYPES = ['arms_trade_embargo', 'financial_sanctions'];

async function loadConfederations(simulationId) {
  const rows = await all(
    'SELECT confederation_state_id, member_state_id FROM simulation_confederation_members WHERE simulation_id = ? ORDER BY member_state_id;',
    [simulationId]
  );
  const confederations = {};
  rows.forEach((row) => {
    confederations[row.confederation_state_id] = [...(confederations[row.confederation_state_id] ?? []), Number(row.member_state_id)];
  });
  return confederations;
}

// Neotplaceni dug drzave: krediti drugih drzava i MMF krediti.
async function loadDebts(simulationId) {
  const rows = await all(
    `SELECT to_state_id AS state_id, SUM(remaining_amount) AS debt FROM simulation_state_budget_transfers
     WHERE simulation_id = ? AND transfer_mode = 'credit' AND status = 'active' GROUP BY to_state_id
     UNION ALL
     SELECT to_state_id AS state_id, SUM(remaining_amount) AS debt FROM simulation_un_imf_loans
     WHERE simulation_id = ? AND status = 'active' GROUP BY to_state_id;`,
    [simulationId, simulationId]
  );
  const debts = {};
  rows.forEach((row) => {
    debts[row.state_id] = Math.round((debts[row.state_id] ?? 0) + (Number(row.debt) || 0));
  });
  return debts;
}

async function loadReparations(simulationId) {
  const rows = await all(
    `SELECT id, status, debtor_state_id, creditor_state_id, debtor_name_snapshot, creditor_name_snapshot, total_amount
     FROM simulation_war_peace_reparations WHERE simulation_id = ?;`,
    [simulationId]
  );
  return Object.fromEntries(rows.map((row) => [row.id, {
    status: row.status,
    debtor: { id: Number(row.debtor_state_id), name: row.debtor_name_snapshot },
    creditor: { id: Number(row.creditor_state_id), name: row.creditor_name_snapshot },
    total: Math.round(Number(row.total_amount) || 0)
  }]));
}

async function loadSanctions(simulationId) {
  const sanctions = {};
  for (const type of SANCTION_TYPES) {
    (await listActiveUnMeasures(simulationId, type)).forEach((measure) => {
      sanctions[measure.id] = {
        type,
        resolutionNumber: measure.resolutionNumber,
        states: measure.states.map((state) => ({ id: state.stateId, name: state.stateName }))
      };
    });
  }
  return sanctions;
}

// Sastav vlade po drzavi za vesti o imenovanjima (REQ-SW-316): funkcija -> inzenjer sa perkom i nivoom perka.
async function loadGovernments(simulationId) {
  const governments = {};
  (await listSimulationGovernmentPosts(simulationId)).forEach(({ stateId, post, engineer }) => {
    governments[stateId] = {
      ...(governments[stateId] ?? {}),
      [post]: {
        id: engineer.id,
        name: `${engineer.firstName} ${engineer.lastName}`,
        level: engineer.level,
        perk: findPerk(engineer.perkKey)?.label ?? null,
        perkLevel: resolvePerkProgress(engineer.perkXp).perkLevel
      }
    };
  });
  return governments;
}

async function loadCabinetReshuffleTurns(simulationId) {
  const rows = await all(
    'SELECT id, last_cabinet_reshuffle_turn FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL'
      + ' AND last_cabinet_reshuffle_turn IS NOT NULL;',
    [simulationId]
  );
  return Object.fromEntries(rows.map(({ id, last_cabinet_reshuffle_turn }) => [id, last_cabinet_reshuffle_turn]));
}

async function loadChroniclePolitics(simulationId) {
  return {
    confederations: await loadConfederations(simulationId),
    debts: await loadDebts(simulationId),
    reparations: await loadReparations(simulationId),
    sanctions: await loadSanctions(simulationId),
    governments: await loadGovernments(simulationId),
    cabinetReshuffleTurns: await loadCabinetReshuffleTurns(simulationId)
  };
}

async function listCityNationalities(simulationId) {
  const rows = await all(
    'SELECT city_id, nationality_id, population FROM simulation_city_population_nationalities WHERE simulation_id = ?;',
    [simulationId]
  );
  const byCity = new Map();
  rows.forEach((row) => {
    const list = byCity.get(Number(row.city_id)) ?? [];
    list.push({ nationalityId: Number(row.nationality_id), population: Number(row.population) || 0 });
    byCity.set(Number(row.city_id), list);
  });
  return byCity;
}

export { listCityNationalities, loadChroniclePolitics };
