import { all } from '../../config/database.js';
import { listPendingOffers } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { listPendingUnifications } from '../../repositories/unification/unificationRepository.js';
import { OFFER_KIND_LABELS } from '../../../../shared/diplomacy/index.js';

// Dolazna posta za Srediste (REQ-SW-661): predlozi sporazuma i ujedinjenja koja cekaju igraca.

function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

async function listStateNames(simulationId, stateIds) {
  if (!stateIds.length) return new Map();
  const rows = await all(
    `SELECT id, name FROM simulation_states WHERE simulation_id = ? AND id IN (${placeholders(stateIds)});`,
    [simulationId, ...stateIds]
  );
  return new Map(rows.map((row) => [Number(row.id), row.name]));
}

async function listIncomingMail(simulationId, stateIds) {
  if (!stateIds.length) return [];
  const owned = new Set(stateIds.map(Number));
  const [offers, unifications] = await Promise.all([
    listPendingOffers(simulationId),
    listPendingUnifications(simulationId)
  ]);
  const incomingOffers = offers.filter((offer) => owned.has(offer.toStateId));
  const incomingUnifications = unifications.filter((offer) => owned.has(offer.absorbedStateId));
  const nameIds = [
    ...incomingOffers.flatMap((offer) => [offer.fromStateId, offer.toStateId]),
    ...incomingUnifications.flatMap((offer) => [offer.hostStateId, offer.absorbedStateId])
  ];
  const names = await listStateNames(simulationId, [...new Set(nameIds)]);

  const mail = [
    ...incomingOffers.map((offer) => ({
      id: `offer-${offer.id}`,
      type: 'treaty_offer',
      offerId: offer.id,
      kind: offer.kind,
      title: OFFER_KIND_LABELS?.[offer.kind] ?? offer.kind,
      fromStateId: offer.fromStateId,
      fromName: names.get(offer.fromStateId) ?? `Država #${offer.fromStateId}`,
      toStateId: offer.toStateId,
      toName: names.get(offer.toStateId) ?? `Država #${offer.toStateId}`,
      deadlineTurn: offer.deadlineTurn,
      terms: offer.terms ?? {},
      summary: offer.terms?.text || null
    })),
    ...incomingUnifications.map((offer) => ({
      id: `unification-${offer.id}`,
      type: 'unification',
      unificationId: offer.id,
      kind: 'unification',
      title: 'Ponuda ujedinjenja',
      fromStateId: offer.hostStateId,
      fromName: offer.hostName || names.get(offer.hostStateId) || `Država #${offer.hostStateId}`,
      toStateId: offer.absorbedStateId,
      toName: offer.absorbedName || names.get(offer.absorbedStateId) || `Država #${offer.absorbedStateId}`,
      deadlineTurn: offer.deadlineTurn,
      terms: {},
      summary: `${offer.hostName} nudi ujedinjenje sa ${offer.absorbedName}`
    }))
  ];
  return mail.sort((left, right) => (Number(left.deadlineTurn) || 0) - (Number(right.deadlineTurn) || 0)
    || String(left.id).localeCompare(String(right.id)));
}

export { listIncomingMail };
