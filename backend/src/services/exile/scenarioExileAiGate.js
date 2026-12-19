import { decideExileAiAction, findExileAiRule, findScenarioExileRules } from '../../../../shared/government/scenarioExileAiRules.js';
import { all } from '../../config/database.js';
import { listFederalUnitsOnRepublic } from '../../repositories/confederation/secessionUnitSplitRepository.js';
import { listStateNameScheduleRows } from '../../repositories/stateNames/stateNameScheduleRepository.js';
import { findMapTemplateByName } from '../maps/mapCatalogService.js';
import { listDrivenExiles } from './drivenExiles.js';

// Scenarijska AI pravila za vlade u egzilu (REQ-SW-1279, Issue #652): činjenice iz partije za pravila iz
// shared/government/scenarioExileAiRules.js. Partija se prepoznaje po mapi (i starim imenima Balkan 1950/1960),
// države po imenu sa starta (simulation_state_name_schedules). Igrač-pokrovitelj nema ograničenja.

async function loadScenarioRules(simulationId) {
  const [row] = await all('SELECT map_name, current_year FROM simulations WHERE id = ?;', [simulationId]);
  const rules = findScenarioExileRules(findMapTemplateByName(row?.map_name)?.id);
  return rules ? { rules, year: Number(row.current_year) } : null;
}

async function listDeclaredRepublicIds(simulationId) {
  const rows = await all('SELECT DISTINCT republic_state_id, confederation_state_id FROM simulation_independence_crises WHERE simulation_id = ?;', [simulationId]);
  return rows.map((row) => ({ republicId: Number(row.republic_state_id), confederationId: Number(row.confederation_state_id) }));
}

// Godina formiranja krnje federacije: prva promjena imena federacije u ime iz stavke federation_rump.
async function findRumpYear(simulationId, federationRow) {
  const names = federationRow.schedule.filter((entry) => entry.event === 'federation_rump').map((entry) => entry.name);
  if (!names.length) return null;
  const [row] = await all(
    `SELECT MIN(year) AS year FROM simulation_state_name_changes
     WHERE simulation_id = ? AND state_id = ? AND new_name IN (${names.map(() => '?').join(', ')});`,
    [simulationId, federationRow.stateId, ...names]
  );
  return row?.year === null || row?.year === undefined ? null : Number(row.year);
}

const leftFederation = (row) => Boolean(row && row.startConfederationId !== null && row.confederationId === null);

async function buildFacts(simulationId, context, sponsorRow, hostRow) {
  const { rows, declared, federationRow, year } = context;
  const federationId = federationRow?.stateId ?? null;
  const facts = { year, sponsorLeftFederation: leftFederation(sponsorRow), hostIndependent: leftFederation(hostRow) };
  facts.hostDeclared = facts.hostIndependent || declared.some((entry) => entry.republicId === hostRow.stateId);
  facts.federalUnitsOnHost = federationId === null || !facts.hostIndependent ? 0
    : (await listFederalUnitsOnRepublic(simulationId, { federalStateIds: [federationId], republicStateId: hostRow.stateId })).length;
  facts.breakupStarted = federationId !== null && (declared.some((entry) => entry.confederationId === federationId)
    || rows.some((row) => row.startConfederationId === federationId && row.confederationId === null));
  facts.rumpYear = federationRow ? await findRumpYear(simulationId, federationRow) : null;
  return facts;
}

// Provjera jedne AI radnje pokrovitelja prema domaćinu (država u kojoj vlada u egzilu djeluje / meta ustanka).
// Vraća { allowed: true } ili { allowed: false, reason }.
async function checkScenarioExileAction(simulationId, sponsorId, hostId, action) {
  const scenario = await loadScenarioRules(simulationId);
  if (!scenario) return { allowed: true };
  if (!(await listDrivenExiles(simulationId, [Number(sponsorId)])).length) return { allowed: true };
  const rows = await listStateNameScheduleRows(simulationId);
  const byId = new Map(rows.map((row) => [row.stateId, row]));
  const sponsorRow = byId.get(Number(sponsorId));
  const hostRow = byId.get(Number(hostId));
  const rule = findExileAiRule(scenario.rules, sponsorRow?.baseName, hostRow?.baseName);
  if (!rule) return { allowed: true };
  const context = {
    rows, year: scenario.year, declared: await listDeclaredRepublicIds(simulationId),
    federationRow: rows.find((row) => row.baseName === scenario.rules.federation) ?? null
  };
  return decideExileAiAction(rule, action, await buildFacts(simulationId, context, sponsorRow, hostRow));
}

async function findMovementHostId(simulationId, movementStateId) {
  const [row] = await all('SELECT host_state_id FROM simulation_kin_movements WHERE simulation_id = ? AND movement_state_id = ?;', [simulationId, movementStateId]);
  return row?.host_state_id === null || row?.host_state_id === undefined ? null : Number(row.host_state_id);
}

// Sinhroni filter za AI planer (form_state): unaprijed provjerene radnje za date domaćine.
async function loadExileActionFilter(simulationId, sponsorId, hostIds, actions) {
  const blocked = new Set();
  if (await loadScenarioRules(simulationId)) {
    for (const hostId of new Set([...hostIds].map(Number).filter((id) => Number.isInteger(id) && id > 0))) {
      for (const action of actions) {
        if (!(await checkScenarioExileAction(simulationId, sponsorId, hostId, action)).allowed) blocked.add(`${action}:${hostId}`);
      }
    }
  }
  return (action, hostId) => !blocked.has(`${action}:${Number(hostId)}`);
}

export { checkScenarioExileAction, findMovementHostId, loadExileActionFilter };
