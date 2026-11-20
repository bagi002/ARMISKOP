import { all } from '../../config/database.js';
import { RELATION_DELTAS, TREATY_KINDS } from '../../../../shared/diplomacy/index.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { refuseAllianceCall, rejectUltimatum } from './diplomacyOfferOutcomes.js';
import { ensureDiplomacySeeded } from './diplomacySeedRepository.js';
import { adjustRelation, applyDiplomacyEvent, decayRelations } from './relationRepository.js';
import { endTreaty, listActiveTreaties } from './treatyRepository.js';
import { listPendingOffers, resolveOffer } from './treatyOfferRepository.js';
import { applySecessionPassageExpiry } from '../confederation/secessionPassageExpiryRepository.js';

// Diplomatski korak poteza (REQ-SW-369): rokovi sporazuma i ponuda, blijedjenje, bonusi sporazuma i okupacija.
async function expireTreaties(simulationId, turn) {
  for (const treaty of await listActiveTreaties(simulationId)) {
    if (treaty.endTurn === null || treaty.endTurn > turn) continue;
    const noticed = treaty.noticeTurn !== null;
    if (treaty.kind === 'passage' && treaty.terms?.secessionWithdrawal) {
      await applySecessionPassageExpiry(simulationId, treaty);
    }
    await endTreaty(treaty.id, noticed ? 'cancelled' : 'expired', turn, noticed ? 'notice' : 'term');
    await applyDiplomacyEvent(simulationId, {
      turn, stateAId: treaty.stateAId, stateBId: treaty.stateBId, kind: 'treaty_expired',
      note: `${TREATY_KINDS[treaty.kind].label} ${noticed ? 'raskinut po najavi' : 'istekao'}`, refKey: `treaty_end:${treaty.id}`
    });
  }
}

async function settleDueOffers(simulationId, turn) {
  for (const offer of await listPendingOffers(simulationId)) {
    if (offer.deadlineTurn > turn) continue;
    if (offer.kind === 'ultimatum') {
      if (await resolveOffer(offer.id, 'rejected', turn, 'Rok istekao')) await rejectUltimatum(simulationId, offer, turn, true);
    } else if (offer.kind === 'alliance_call') {
      if (await resolveOffer(offer.id, 'rejected', turn, 'Rok istekao')) await refuseAllianceCall(simulationId, offer, turn, true);
    } else {
      await resolveOffer(offer.id, 'expired', turn, 'Ponuda istekla');
    }
  }
}

async function applyTreatyBonuses(simulationId, turn) {
  for (const treaty of await listActiveTreaties(simulationId)) {
    await adjustRelation(simulationId, treaty.stateAId, treaty.stateBId, TREATY_KINDS[treaty.kind].perTurn, turn);
  }
}

async function applyOccupationPenalties(simulationId, turn) {
  const map = await findSimulationMap(simulationId);
  if (!map) return;
  const cities = await all('SELECT state_id, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId]);
  for (const city of cities) {
    const official = resolveCityOfficialStateId(map, { cell: city.map_cell });
    if (official === null || official === Number(city.state_id)) continue;
    await adjustRelation(simulationId, official, Number(city.state_id), RELATION_DELTAS.occupiedCityPerTurn, turn);
  }
}

async function applyDiplomacyTurn(simulationId, turnClock) {
  const turn = Number(turnClock.turnNumber);
  await ensureDiplomacySeeded(simulationId);
  await expireTreaties(simulationId, turn);
  await settleDueOffers(simulationId, turn);
  await decayRelations(simulationId, turn);
  await applyTreatyBonuses(simulationId, turn);
  await applyOccupationPenalties(simulationId, turn);
}

export { applyDiplomacyTurn };
