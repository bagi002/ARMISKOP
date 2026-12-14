import {
  acceptsFederalOffer, needsFederalOffer, resolveFederalHandover
} from '../../../../shared/confederation/index.js';
import { createHexGrid } from '../../../../shared/map/index.js';
import { all } from '../../config/database.js';
import { loadStateNationalityMap } from '../nationality/nationalityCatalogRepository.js';
import { listActiveWarSides } from '../premier/premierWarRepository.js';
import { loadCityCompositions } from '../simulationCityNationalityRepository.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { collectRegions, loadMembersByConfederation, loadPeaceKeptCells, resolveOpponents } from './federalHandoverRegions.js';
import {
  insertFederalOffer, loadFederalOfferHistory, persistFederalTransfers, transferFederalLocals
} from './federalTerritoryOfferRepository.js';

// Konfederacija svaki potez vraca clanici njenu zvanicnu teritoriju (REQ-SW-772). Osvojeno u ratu koji traje
// ostaje federalno; poslije mira se nudi clanici koja ponudu prihvata ili odbija (REQ-SW-807).
async function loadHandoverContext(simulationId, map) {
  const [wars, compositions, nationalityByState, cities, players, peaceKept, offers] = await Promise.all([
    listActiveWarSides(simulationId), loadCityCompositions(simulationId), loadStateNationalityMap(simulationId),
    all('SELECT id, name, map_cell FROM simulation_cities WHERE simulation_id = ? AND map_cell IS NOT NULL;', [simulationId]),
    all('SELECT id FROM simulation_states WHERE simulation_id = ? AND player_id IS NOT NULL AND absorbed_into_state_id IS NULL;', [simulationId]),
    loadPeaceKeptCells(simulationId), loadFederalOfferHistory(simulationId)
  ]);
  return {
    map, wars, compositions, nationalityByState, cities, peaceKept, offers,
    playerIds: new Set(players.map((row) => Number(row.id))),
    cityNames: new Map(cities.map((city) => [Number(city.id), city.name])),
    grid: createHexGrid(map.cols, map.rows),
    holderByCell: new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.holders[local])]))
  };
}

// Primalac oblasti: igrac koji je odbio tu oblast i AI koja ne bi prihvatila ispadaju, pa se bira sledeci.
function resolveRegionDecision(context, region, members, composition) {
  let candidates = members;
  for (;;) {
    const target = resolveFederalHandover({ ...region, composition }, candidates);
    if (!target || !needsFederalOffer(target)) return target ? { ...target, mode: 'transfer' } : null;
    const member = candidates.find((entry) => entry.stateId === target.stateId);
    const isPlayer = context.playerIds.has(target.stateId);
    const refused = isPlayer
      ? context.offers.isRefused(target.stateId, region.regionKey)
      : !acceptsFederalOffer(target, member, composition);
    if (!refused) return { ...target, mode: isPlayer ? 'offer' : 'transfer' };
    candidates = candidates.filter((entry) => entry.stateId !== target.stateId);
  }
}

async function handOverRegion(simulationId, context, { confederationId, region, target, turnNumber }) {
  if (target.mode === 'transfer') {
    transferFederalLocals(context.map, context.holderByCell, confederationId, target.stateId, region.locals);
    return { confederationId, ...target, cellCount: region.locals.length };
  }
  if (turnNumber === null) return null;
  const cells = region.locals.map((local) => Number(context.map.landCells[local]));
  await insertFederalOffer(simulationId, {
    confederationId, stateId: target.stateId, regionKey: region.regionKey, cells,
    cityName: context.cityNames.get(region.cityId), turnNumber
  });
  return { confederationId, ...target, cellCount: 0, offeredCells: cells.length };
}

async function applyFederalHandover(simulationId, { turnNumber = null } = {}) {
  const membersOf = await loadMembersByConfederation(simulationId);
  if (!membersOf.size) return [];
  const map = await findSimulationMap(simulationId);
  const held = new Set((map?.holders ?? []).map(Number));
  const confederationIds = [...membersOf.keys()].filter((id) => held.has(id));
  if (!confederationIds.length) return [];

  const context = await loadHandoverContext(simulationId, map);
  const handovers = [];
  for (const confederationId of confederationIds) {
    const opponents = resolveOpponents(context.wars, confederationId, membersOf);
    const members = membersOf.get(confederationId).filter((id) => !opponents.has(id))
      .map((stateId) => ({ stateId, nationalityId: Number(context.nationalityByState.get(stateId) ?? 0) || null }));
    for (const entry of collectRegions(context, confederationId)) {
      const region = { ...entry, regionKey: `${confederationId}:${entry.key}`, ownerAtWar: opponents.has(entry.officialStateId) };
      if (context.offers.pendingRegions.has(region.regionKey)) continue;
      const composition = context.compositions.get(region.cityId) ?? new Map();
      const target = resolveRegionDecision(context, region, members, composition);
      const handover = target && await handOverRegion(simulationId, context, { confederationId, region, target, turnNumber });
      if (handover) handovers.push(handover);
    }
  }
  const transfers = handovers.filter((entry) => entry.cellCount > 0);
  // Okupirana celija ostaje okupirana i pod clanicom; zvanicno prelazi samo ono sto je KF dobila mirom (REQ-SW-544).
  if (transfers.length) await persistFederalTransfers(simulationId, map, context.holderByCell, transfers);
  return handovers;
}

export { applyFederalHandover };
