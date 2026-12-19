// Statusi, filteri i izbor stavke za liste tendera i pregovora na marketu (REQ-SW-1050, REQ-SW-1052).
// Bez zavisnosti od formatiranja, pa ih testovi učitavaju direktno.
const TENDER_STATUS = Object.freeze({
  open: { label: 'Otvoren · izaberi ponudu', tone: 'green' },
  development: { label: 'Kompanija razvija model', tone: 'gold' },
  awarded: { label: 'Ugovor potpisan', tone: 'green' },
  expired: { label: 'Istekao bez ponude', tone: 'red' },
  cancelled: { label: 'Otkazan', tone: 'red' }
});
const ACTIVE_TENDER_STATUSES = new Set(['open', 'development']);

function describeTenderStatus(status) {
  return TENDER_STATUS[status] ?? { label: status ?? '-', tone: 'neutral' };
}

function isActiveTender(tender) {
  return ACTIVE_TENDER_STATUSES.has(tender?.status);
}

function countOfferedBids(tender) {
  return (tender?.bids ?? []).filter((bid) => bid.status !== 'declined').length;
}

// Filter U toku / Završeni sa brojem, isti obrazac kao Aktivne / Završene na nabavkama vojske (REQ-SW-957).
function buildTenderFilterTabs(tenders) {
  const active = tenders.filter(isActiveTender).length;
  return [
    { key: 'active', label: 'U toku', badge: String(active) },
    { key: 'closed', label: 'Završeni', badge: String(tenders.length - active) }
  ];
}

function filterTenders(tenders, filter) {
  return tenders.filter((tender) => (filter === 'closed') !== isActiveTender(tender));
}

// Izabran je traženi tender ako je u listi, inače prvi otvoren, pa prvi u listi.
function resolveSelectedTender(tenders, requestedId) {
  return tenders.find((tender) => tender.id === requestedId)
    ?? tenders.find((tender) => tender.status === 'open')
    ?? tenders[0]
    ?? null;
}

function buildNegotiationFilterTabs(negotiations) {
  const open = negotiations.filter((negotiation) => negotiation.status === 'offered').length;
  return [
    { key: 'open', label: 'Otvoreni', badge: String(open) },
    { key: 'closed', label: 'Zatvoreni', badge: String(negotiations.length - open) }
  ];
}

function filterNegotiations(negotiations, filter) {
  return negotiations.filter((negotiation) => (filter === 'closed') !== (negotiation.status === 'offered'));
}

function contractArmyLink(simulationId, armyId) {
  return armyId ? `/simulations/${simulationId}/armies/${armyId}?view=procurement` : null;
}

export {
  buildNegotiationFilterTabs, buildTenderFilterTabs, contractArmyLink, countOfferedBids, describeTenderStatus,
  filterNegotiations, filterTenders, isActiveTender, resolveSelectedTender
};
