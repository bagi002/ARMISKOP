import { all } from '../../config/database.js';
import { findConfederationOfState } from '../../repositories/confederationMembershipRepository.js';
import { listKinMovements } from '../../repositories/nationality/kinMovementRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listExileStateIds } from '../../repositories/simulationCityEconomyContextRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { listSimulationCities } from '../../repositories/simulationCityRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { resolveNationalShare } from '../../../../shared/economy/index.js';
import { conflictError, notFoundError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';

async function loadSponsor(simulationId, stateIdValue) {
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const [row] = await all(
    `SELECT id, name, player_id, nationality_id, is_un_entity, is_confederation FROM simulation_states
     WHERE simulation_id = ? AND id = ? AND absorbed_into_state_id IS NULL;`,
    [simulationId, stateId]
  );
  if (!row) throw notFoundError('Drzava nije pronadjena u ovoj simulaciji.', 'state_not_found');
  if (Number(row.is_un_entity) === 1) throw conflictError('UN ne pomaze nacionalnostima.', 'kin_support_not_allowed');
  if (!row.nationality_id) throw conflictError('Drzava nema titularnu nacionalnost.', 'nationality_missing');
  return {
    id: stateId,
    name: row.name,
    nationalityId: Number(row.nationality_id),
    isConfederation: Number(row.is_confederation) === 1,
    playerId: row.player_id === null ? null : Number(row.player_id)
  };
}

// Sopstven grad i grad clanice koji konfederacija placa kao svoj imaju obicnu cijenu i svoju formu.
async function isForeignCity(simulationId, sponsor, city) {
  if (Number(city.stateId) === sponsor.id) return false;
  if (!sponsor.isConfederation) return true;
  return (await findConfederationOfState(simulationId, city.stateId))?.id !== sponsor.id;
}

async function loadKinSituation(simulationId, sponsor) {
  const compositions = await loadCityCompositions(simulationId);
  const foreignCities = [];
  for (const city of await listSimulationCities(simulationId)) {
    if (!(await isForeignCity(simulationId, sponsor, city))) continue;
    foreignCities.push({ ...city, share: resolveNationalShare(compositions.get(city.id), sponsor.nationalityId) });
  }
  const exiles = await listExileStateIds(simulationId, await findSimulationMap(simulationId));
  const movements = (await listKinMovements(simulationId, sponsor.id)).map((movement) => ({
    ...movement,
    isExile: exiles.has(movement.id),
    // Sponzor usmjerava pokret koji vodi AI ili isti igrac; pokret drugog igraca vise ne (REQ-SW-706).
    canDirect: movement.playerId === null || movement.playerId === sponsor.playerId
  }));
  const titular = await loadStateNationalityMap(simulationId);
  // Jedna vlada u egzilu po drzavi dijaspore; sponzor moze imati vlade za vise drzava (Issue #272).
  const directed = movements.filter((movement) => movement.isExile && movement.canDirect);
  const activeMovement = directed[0] ?? null;
  const movementByHost = new Map();
  directed.filter((movement) => movement.hostStateId).forEach((movement) => {
    if (!movementByHost.has(Number(movement.hostStateId))) movementByHost.set(Number(movement.hostStateId), movement);
  });
  let foundBlocker = null;
  if (exiles.has(sponsor.id)) foundBlocker = 'Vlada u egzilu ne osniva drugu vladu u egzilu.';
  else if (!foreignCities.some((city) => city.share > 0 && titular.get(Number(city.stateId)) !== sponsor.nationalityId)) {
    foundBlocker = 'Nema tvoje nacionalnosti u drzavi druge titularne nacionalnosti.';
  }
  return { foreignCities, movements, activeMovement, movementByHost, foundBlocker };
}

// Zabrana osnivanja za izabranu drzavu: opsta zabrana ili vec postojeca vlada sa tom jurisdikcijom.
function resolveHostBlocker(situation, hostStateId) {
  if (situation.foundBlocker) return situation.foundBlocker;
  const taken = situation.movementByHost.get(Number(hostStateId));
  return taken ? `Vec finansiras vladu u egzilu ${taken.name} za ovu drzavu.` : null;
}

export { isForeignCity, loadKinSituation, loadSponsor, resolveHostBlocker };
