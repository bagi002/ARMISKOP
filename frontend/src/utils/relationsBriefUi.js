import { TREATY_KINDS } from './diplomacyUi.js';
import { formatRoundedCurrency } from './displayNumber.js';
import { involvesPair } from './relationsUi.js';

// Vrh kartice Odnosi i istorija para (REQ-SW-680). Ciste funkcije.
const DECISION_LABELS = Object.freeze({
  credit_offer: 'Ponude kredita',
  credit_request: 'Zahtjevi za kredit',
  confederation_join: 'Zahtjevi za pristup konfederaciji',
  confederation_admission_offer: 'Ponude prijema u konfederaciju',
  secession_pact_offer: 'Ponude dogovora o zajednickom izlasku',
  confederation_join_vote: 'Glasanja o prijemu u konfederaciju',
  confederation_rights_demand: 'Zahtjevi clanica',
  confederation_rights_propose: 'Predlog uslova konfederaciji',
  confederation_rights_answer: 'Odgovori konfederacije',
  federal_territory_offer: 'Ponude teritorije konfederacije',
  confederation_budget_request: 'Budzetske preporuke konfederacije',
  treaty_offer_answer: 'Odgovori na moje ponude',
  independence_response: 'Proglasenja nezavisnosti',
  independence_vote: 'Glasanja o nezavisnosti clanice',
  declare_war: 'Predlozi rata',
  join_war: 'Predlozi ulaska u rat',
  peace_offer: 'Ponude mira'
});

function groupTreatiesByKind(stateId, treaties, names) {
  const active = treaties.filter((treaty) => treaty.status === 'active');
  return Object.entries(TREATY_KINDS).map(([key, kind]) => {
    const partners = active
      .filter((treaty) => treaty.kind === key)
      .map((treaty) => (treaty.stateAId === stateId ? treaty.stateBId : treaty.stateAId));
    return { key, label: kind.label, partners: [...new Set(partners)].map((id) => ({ id, name: names.get(id) ?? `#${id}` })) };
  }).filter((group) => group.partners.length > 0);
}

// Devet ponuda kredita je jedan red sa devet davalaca, ne devet redova.
function groupDecisions(decisions, names) {
  const groups = new Map();
  decisions.forEach((decision) => groups.set(decision.kind, [...(groups.get(decision.kind) ?? []), decision]));
  return [...groups].map(([kind, items]) => ({
    kind,
    count: items.length,
    title: items.length === 1 ? items[0].summary : DECISION_LABELS[kind] ?? 'Odluke',
    details: items.length === 1 ? [] : items.map((item) => ({
      id: item.id,
      text: names.has(item.counterpartId)
        ? [names.get(item.counterpartId), item.amount ? formatRoundedCurrency(item.amount) : null].filter(Boolean).join(' ')
        : item.summary
    })),
    deadline: Math.min(...items.map((item) => item.expiresTurn))
  })).sort((left, right) => left.deadline - right.deadline);
}

// Za tudju drzavu (isOwn = false) nista ne ceka mene: sve na cekanju je samo pregled.
function buildAttention(stateId, { offers = [], unifications = [], awaiting = null }, { proposals = 0, isOwn = true } = {}) {
  const pendingOffers = offers.filter((offer) => offer.status === 'pending');
  const pendingUnifications = unifications.filter((offer) => offer.status === 'pending');
  const incoming = isOwn ? pendingOffers.filter((offer) => offer.toStateId === stateId) : [];
  const incomingUnifications = isOwn ? pendingUnifications.filter((offer) => offer.absorbedStateId === stateId) : [];
  const decisions = isOwn ? awaiting?.decisions ?? [] : [];
  const negotiations = isOwn ? awaiting?.negotiations ?? [] : [];
  const proposalCount = isOwn ? proposals : 0;
  return {
    incoming,
    incomingUnifications,
    outgoing: pendingOffers.filter((offer) => !incoming.includes(offer)),
    outgoingUnifications: pendingUnifications.filter((offer) => !incomingUnifications.includes(offer)),
    decisions,
    negotiations,
    proposals: proposalCount,
    total: incoming.length + incomingUnifications.length + decisions.length + negotiations.length + proposalCount
  };
}

// Uzastopni isti dogadjaji se spajaju ("Ispunjen ugovor x6") da ne sakriju ostale razloge.
function buildPairHistory(stateId, otherId, events) {
  const groups = [];
  events.filter((event) => involvesPair(event.stateAId, event.stateBId, stateId, otherId)).forEach((event) => {
    const last = groups[groups.length - 1];
    if (last && last.kind === event.kind && last.actorId === event.stateAId) {
      last.count += 1;
      last.fromTurn = event.turnNumber;
      last.delta += event.relationDelta;
      return;
    }
    groups.push({
      id: event.id, kind: event.kind, actorId: event.stateAId, count: 1, note: event.note,
      fromTurn: event.turnNumber, toTurn: event.turnNumber, delta: event.relationDelta
    });
  });
  return groups;
}

export { buildAttention, buildPairHistory, groupDecisions, groupTreatiesByKind };
