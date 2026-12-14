import { FEDERAL_TERRITORY_OFFER_KIND } from '../../../../shared/confederation/index.js';
import { applyHolderTransferKeepingOccupation } from '../../../../shared/confederation/territoryTransferPolicy.js';
import { PENDING_DECISION_STATUS, resolvePendingExpiry } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { createMapDomain, toLocals } from '../../models/simulationMapModel.js';
import { conflictError } from '../../services/warErrors.js';
import { syncAirBaseOwners } from '../airBases/airBaseRepository.js';
import { insertPendingDecision, listDecisionsByKindSince } from '../government/pendingDecisionRepository.js';
import { listActiveWarSides } from '../premier/premierWarRepository.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { loadMembersByConfederation, resolveOpponents } from './federalHandoverRegions.js';

// Ponuda federalne teritorije clanici-igracu (REQ-SW-807): depesa koju clanica prihvata ili odbija.
const offerKey = (stateId, regionKey) => `${Number(stateId)}|${regionKey}`;

// Istorija ponuda: otvorena ponuda ceka odgovor, odbijena/istekla iskljucuje tu clanicu za tu oblast.
async function loadFederalOfferHistory(simulationId) {
  const decisions = await listDecisionsByKindSince(simulationId, FEDERAL_TERRITORY_OFFER_KIND, 0);
  const pendingRegions = new Set();
  const refused = new Set();
  decisions.forEach((decision) => {
    const regionKey = decision.payload?.regionKey;
    if (decision.status === PENDING_DECISION_STATUS.PENDING) pendingRegions.add(regionKey);
    else if (decision.status !== PENDING_DECISION_STATUS.CONFIRMED) refused.add(offerKey(decision.stateId, regionKey));
  });
  return { pendingRegions, isRefused: (stateId, regionKey) => refused.has(offerKey(stateId, regionKey)) };
}

async function insertFederalOffer(simulationId, { confederationId, stateId, regionKey, cells, cityName, turnNumber }) {
  const [kf] = await all('SELECT name FROM simulation_states WHERE id = ?;', [confederationId]);
  await insertPendingDecision({
    simulationId,
    stateId,
    post: 'foreign',
    optionKey: 'foreign.confederation',
    kind: FEDERAL_TERRITORY_OFFER_KIND,
    payload: { confederationId, regionKey, cells },
    summary: `${kf?.name ?? 'Konfederacija'} nudi teritoriju${cityName ? ` kod grada ${cityName}` : ''} (${cells.length} celija).`,
    createdTurn: turnNumber,
    expiresTurn: resolvePendingExpiry(turnNumber)
  });
}

// Prenos drzanja; zvanicna granica se mijenja samo za celije koje su zvanicno federalne (dobijene mirom).
function transferFederalLocals(map, holderByCell, confederationId, stateId, locals) {
  applyHolderTransferKeepingOccupation(map, locals, confederationId, stateId);
  locals.forEach((local) => holderByCell.set(Number(map.landCells[local]), stateId));
}

async function persistFederalTransfers(simulationId, map, holderByCell, transfers) {
  await saveMapOwnership(map);
  for (const entry of transfers) await moveTerritoryKm2(entry.confederationId, entry.stateId, entry.cellCount * map.cellKm2);
  await syncSimulationCities(simulationId);
  await syncAirBaseOwners(simulationId, holderByCell);
}

// Izvrsilac prihvatanja ponude: predaje celije koje konfederacija i dalje drzi.
async function executeFederalTerritoryOffer(simulationId, decision) {
  const confederationId = Number(decision.payload?.confederationId);
  const stateId = Number(decision.stateId);
  const membersOf = await loadMembersByConfederation(simulationId);
  if (!(membersOf.get(confederationId) ?? []).includes(stateId)) {
    throw conflictError('Drzava vise nije clanica konfederacije.', 'federal_offer_not_member');
  }
  if (resolveOpponents(await listActiveWarSides(simulationId), confederationId, membersOf).has(stateId)) {
    throw conflictError('Clanica je u ratu sa konfederacijom.', 'federal_offer_at_war');
  }
  const map = await findSimulationMap(simulationId);
  const locals = toLocals(createMapDomain(map), decision.payload?.cells ?? [])
    .filter((local) => Number(map.holders[local]) === confederationId);
  if (!locals.length) throw conflictError('Konfederacija vise ne drzi ponudjenu teritoriju.', 'federal_offer_gone');
  const holderByCell = new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.holders[local])]));
  transferFederalLocals(map, holderByCell, confederationId, stateId, locals);
  await persistFederalTransfers(simulationId, map, holderByCell, [{ confederationId, stateId, cellCount: locals.length }]);
  return `Preuzeto ${locals.length} celija od konfederacije.`;
}

export {
  executeFederalTerritoryOffer,
  insertFederalOffer,
  loadFederalOfferHistory,
  persistFederalTransfers,
  transferFederalLocals
};
