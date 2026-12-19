import { formatEur } from './cityEconomyUi';
import { resolveUnMembershipEventLabel } from './simulationUnPresentationUi';
import { describeUnMeasure } from './simulationUnMeasureUi';

const UN_TIMELINE_FILTERS = [
  { key: 'all', label: 'Sve' },
  { key: 'membership', label: 'Članstvo' },
  { key: 'resolutions', label: 'Rezolucije' },
  { key: 'imf', label: 'MMF' }
];

// Redosled dogadjaja istog meseca: predlog/zahtev pre odluke, odluka pre ukidanja.
const STEP = { request: 1, proposed: 1, decided: 2, membership: 2, revoked: 3, imf: 3 };

function hasDate(year) {
  return Number.isInteger(year) && year > 0;
}

function resolutionName(resolution) {
  return `Rezolucija br. ${resolution.resolutionNumber} "${resolution.title}"`;
}

function resolutionDetail(resolution) {
  const parts = [`predlagač ${resolution.proposerStateName}`];
  if (resolution.targetStateNames?.length) parts.push(`pravila ciljaju: ${resolution.targetStateNames.join(', ')}`);
  if (resolution.warMandate) {
    parts.push(`mandat UN vojsci: ${resolution.warMandate.warName}, strana ${resolution.warMandate.side} (${resolution.warMandate.sideName})`);
  }
  (resolution.measures ?? []).forEach((measure) => parts.push(describeUnMeasure(measure)));
  const targets = (resolution.supersedes ?? []).map((target) => target.resolutionNumber).join(', ');
  if (targets) parts.push(`${resolution.resolutionKind === 'repeal' ? 'ukida' : 'mijenja'} br. ${targets}`);
  return parts.join(' · ');
}

function resolutionEvents(resolution) {
  const base = { group: 'resolutions', title: resolutionName(resolution), detail: resolutionDetail(resolution) };
  const events = [{
    ...base, id: `res-${resolution.id}-proposed`, tone: 'proposed', label: 'Predložena',
    year: resolution.createdYear, month: resolution.createdMonth, step: STEP.proposed, order: resolution.id
  }];
  if (resolution.status === 'adopted' || resolution.status === 'rejected') {
    const adopted = resolution.status === 'adopted';
    events.push({
      ...base, id: `res-${resolution.id}-decided`, tone: adopted ? 'adopted' : 'rejected',
      label: adopted ? 'Usvojena' : 'Odbijena', year: resolution.decidedYear, month: resolution.decidedMonth,
      step: STEP.decided, order: resolution.id
    });
  }
  if (resolution.isRevoked) {
    events.push({
      ...base, id: `res-${resolution.id}-revoked`, tone: 'revoked', label: 'Ukinuta',
      detail: resolution.revokedByResolutionNumber ? `ukinuta rezolucijom br. ${resolution.revokedByResolutionNumber}` : base.detail,
      year: resolution.revokedYear, month: resolution.revokedMonth, step: STEP.revoked, order: resolution.id
    });
  }
  return events;
}

// Svi dogadjaji UN-a (clanstvo, zahtevi za prijem, rezolucije, MMF krediti), najnoviji prvi.
function buildUnTimeline(unOrganization) {
  const events = [
    ...(unOrganization.membershipEvents ?? []).map((event) => ({
      id: `member-${event.id}`, group: 'membership', tone: event.eventType, title: event.stateName,
      label: resolveUnMembershipEventLabel(event.eventType), detail: '',
      year: event.eventYear, month: event.eventMonth, step: STEP.membership, order: event.id
    })),
    ...(unOrganization.membershipRequests ?? []).map((request) => ({
      id: `request-${request.id}`, group: 'membership', tone: 'request', title: request.stateName,
      label: 'Podnijela zahtjev za prijem', detail: request.status === 'pending' ? 'glasanje u toku' : '',
      year: request.requestedYear, month: request.requestedMonth, step: STEP.request, order: request.id
    })),
    ...(unOrganization.resolutions ?? []).flatMap(resolutionEvents),
    ...(unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active' || loan.status === 'completed').map((loan) => ({
      id: `imf-${loan.id}`, group: 'imf', tone: 'imf', title: loan.toStateName, label: 'Odobren MMF kredit',
      detail: `${formatEur(loan.principalAmount)} · rezolucija br. ${loan.resolutionNumber}`,
      year: loan.approvedYear, month: loan.approvedMonth, step: STEP.imf, order: loan.id
    }))
  ];
  const monthIndex = (event) => (hasDate(event.year) ? event.year * 12 + (event.month || 1) : -Infinity);
  return events.sort((left, right) => monthIndex(right) - monthIndex(left)
    || right.step - left.step
    || right.order - left.order);
}

function filterUnTimeline(events, filterKey) {
  return filterKey === 'all' ? events : events.filter((event) => event.group === filterKey);
}

// Grupisanje vec sortiranih dogadjaja po godini za vertikalnu vremensku liniju (REQ-SW-208).
function groupUnTimelineByYear(events) {
  const groups = [];
  events.forEach((event) => {
    const yearKey = hasDate(event.year) ? event.year : 'bez-datuma';
    const lastGroup = groups[groups.length - 1];
    if (lastGroup && lastGroup.yearKey === yearKey) lastGroup.events.push(event);
    else groups.push({ yearKey, label: hasDate(event.year) ? String(event.year) : 'Bez datuma', events: [event] });
  });
  return groups;
}

export { UN_TIMELINE_FILTERS, buildUnTimeline, filterUnTimeline, groupUnTimelineByYear };
