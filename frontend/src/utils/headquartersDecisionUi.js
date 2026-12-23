import { TREATY_KINDS } from '../../../shared/diplomacy/index.js';
import { withReturnPath } from './cityReturnPath.js';
import { headquartersReturnHref } from './headquartersReturnUi.js';
import { stateRelationsHref } from './diplomacyNavigationUi.js';
import { describeOfferOutcome, describeUnificationOutcome } from './relationsDeskUi.js';

const DECISION_TYPES = {
  decisions: { label: 'Otvori odluku', symbol: 'funkcija' },
  proposals: { label: 'Otvori predlog', symbol: 'raspored', consequence: 'Tvoj odgovor ulazi u odluku o izvršenju predloga.' },
  offers: { label: 'Otvori pregovore', symbol: 'pakt' },
  procurement: { label: 'Otvori pregovor', symbol: 'industrija', consequence: 'Ponuda ističe nakon roka ako ostane bez odgovora.' },
  peace: { label: 'Otvori pregovore', symbol: 'pakt', consequence: 'Odgovor određuje da li pregovori idu dalje prema mirovnom sporazumu.' },
  wars: { label: 'Otvori rat', symbol: 'vojska' }
};

function describeMailConsequence(offer, turnNumber) {
  if (offer.type === 'unification') return describeUnificationOutcome({ absorbedName: offer.toName }).accept[0];
  if (offer.kind === 'ultimatum' || offer.kind === 'alliance_call' || Object.hasOwn(TREATY_KINDS, offer.kind)) {
    return describeOfferOutcome(offer, { turnNumber }).accept[0];
  }
  return offer.summary;
}

function resolveDecisionTarget(item, location, key) {
  const returnTo = headquartersReturnHref(location, key);
  if (item.offer?.offerId != null || item.offer?.unificationId != null) {
    const offer = item.offer;
    return stateRelationsHref(location.simulationId, offer.toStateId, {
      ...(offer.type === 'unification' ? { unification: offer.unificationId } : { offer: offer.offerId }),
      returnTo
    });
  }
  return item.to ? withReturnPath(item.to, returnTo) : undefined;
}

function buildHeadquartersDecisions(groups, turnNumber, location) {
  const rows = groups.flatMap((group) => {
    const type = DECISION_TYPES[group.key];
    return group.items.map((item) => {
      const key = `${group.key}-${item.id}`;
      const info = group.key === 'wars' || Boolean(item.readOnly);
      const turn = item.deadline == null ? Infinity : Number(item.deadline);
      const deadline = Number.isFinite(turn) ? turn : Infinity;
      return {
        ...item, ...type, key, info, deadline,
        urgent: !info && Number.isFinite(deadline) && deadline <= turnNumber + 1,
        consequence: item.offer ? describeMailConsequence(item.offer, turnNumber) : item.consequence ?? type.consequence,
        to: resolveDecisionTarget(item, location, key)
      };
    });
  });
  return rows.sort((a, b) => Number(a.info) - Number(b.info) || a.deadline - b.deadline);
}

export { buildHeadquartersDecisions };
