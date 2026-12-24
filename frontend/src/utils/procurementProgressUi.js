import { countOfferedBids, describeTenderStatus, isActiveTender } from './tenderScreenUi.js';
import { NEGOTIATION_STATUS_LABELS, categoryLabel, formatInteger, formatTurn } from './procurementUi';
import { statusTone } from './procurementTone';

// Pregovori i tenderi u jednom spisku „U toku“ (REQ-SW-1458). Vrsta je u adresi kao ?tab=, pa stare adrese
// ?tab=negotiations i ?tab=tenders otvaraju isti spisak sa filterom.
const PROGRESS_KINDS = Object.freeze({ progress: null, negotiations: 'negotiation', tenders: 'tender' });
const ITEM_PARAMS = Object.freeze({ negotiation: 'negotiation', tender: 'tender' });
const SCOPE_PARAMS = Object.freeze(['scope', 'negotiationScope', 'tenderScope']);

const isProgressTab = (tab) => Object.hasOwn(PROGRESS_KINDS, tab ?? '');

function lowestValue(items) {
  const amounts = items.map(({ totalValue }) => Number(totalValue)).filter(Number.isFinite);
  return amounts.length ? Math.min(...amounts) : null;
}

function toNegotiationRow(negotiation, timeline) {
  const isActive = negotiation.status === 'offered';
  return {
    key: `negotiation:${negotiation.id}`, kind: 'negotiation', id: Number(negotiation.id), source: negotiation,
    isActive, isAwaiting: isActive, deadline: isActive ? negotiation.expiresTurn : null, createdTurn: negotiation.createdTurn,
    title: negotiation.productName,
    detail: [
      `#${negotiation.id}`, negotiation.companyName, `${formatInteger(negotiation.quantity)} kom`,
      negotiation.origin === 'proactive' ? 'ponuda kompanije' : null, `nastao: ${formatTurn(negotiation.createdTurn, timeline)}`
    ].filter(Boolean).join(' · '),
    value: lowestValue(negotiation.variants ?? []),
    status: { label: NEGOTIATION_STATUS_LABELS[negotiation.status] ?? negotiation.status, tone: statusTone(negotiation.status) }
  };
}

// Otvoren tender bez ijedne ponude ne čeka igrača, jer nema šta da izabere.
function toTenderRow(tender, timeline) {
  const bids = countOfferedBids(tender);
  const isOpen = tender.status === 'open';
  return {
    key: `tender:${tender.id}`, kind: 'tender', id: Number(tender.id), source: tender,
    isActive: isActiveTender(tender), isAwaiting: isOpen && bids > 0, deadline: isOpen ? tender.expiresTurn ?? tender.createdTurn : null,
    createdTurn: tender.createdTurn, title: categoryLabel(tender.category),
    detail: [
      `#${tender.id}`, `${formatInteger(tender.quantity)} kom`, tender.armyName, `ponuda: ${bids}`, `raspisan: ${formatTurn(tender.createdTurn, timeline)}`
    ].filter(Boolean).join(' · '),
    value: lowestValue((tender.bids ?? []).filter((bid) => bid.status !== 'declined')),
    status: describeTenderStatus(tender.status)
  };
}

// U toku: najbliži rok prvi, bez roka na kraju. Završeni: najnoviji prvi.
function compareRows(left, right) {
  if (left.isActive !== right.isActive) return left.isActive ? -1 : 1;
  if (!left.isActive) return right.createdTurn - left.createdTurn || right.id - left.id;
  return (left.deadline ?? Infinity) - (right.deadline ?? Infinity) || left.createdTurn - right.createdTurn || left.key.localeCompare(right.key);
}

function buildProgressRows({ negotiations = [], tenders = [], timeline }) {
  return [
    ...negotiations.map((negotiation) => toNegotiationRow(negotiation, timeline)),
    ...tenders.map((tender) => toTenderRow(tender, timeline))
  ].sort(compareRows);
}

const countAwaiting = (rows) => rows.filter((row) => row.isAwaiting).length;

// Izbor iz adrese. Traženi predmet nosi i svoj odjeljak, pa poslije potpisa ili otkaza ostaje izabran među završenima.
function resolveProgress(rows, params) {
  const kind = PROGRESS_KINDS[params.get('tab')] ?? null;
  const ofKind = kind ? rows.filter((row) => row.kind === kind) : rows;
  const requested = ofKind.find((row) => String(row.id) === params.get(ITEM_PARAMS[row.kind])) ?? null;
  const asked = SCOPE_PARAMS.map((key) => params.get(key)).find(Boolean);
  const isClosed = requested ? !requested.isActive : asked === 'closed';
  const visible = ofKind.filter((row) => row.isActive !== isClosed);
  return { ofKind, scope: isClosed ? 'closed' : 'active', visible, selected: requested ?? visible.find((row) => row.isAwaiting) ?? visible[0] ?? null };
}

// Nova adresa: izbor predmeta briše odjeljak (slijedi iz predmeta), a promjena vrste ili odjeljka briše izbor.
function withProgress(params, { tab, scope, row }) {
  const next = new URLSearchParams(params);
  [...SCOPE_PARAMS, ...Object.values(ITEM_PARAMS)].forEach((key) => next.delete(key));
  if (tab) next.set('tab', tab);
  if (scope) next.set('scope', scope);
  if (row) next.set(ITEM_PARAMS[row.kind], row.id);
  return next;
}

function buildKindTabs(rows) {
  const count = (kind) => String(rows.filter((row) => !kind || row.kind === kind).length);
  return [
    { key: 'progress', label: 'Sve', badge: count(null) },
    { key: 'negotiations', label: 'Pregovori', badge: count('negotiation') },
    { key: 'tenders', label: 'Tenderi', badge: count('tender') }
  ];
}

function buildScopeTabs(rows) {
  const active = rows.filter((row) => row.isActive).length;
  return [{ key: 'active', label: 'U toku', badge: String(active) }, { key: 'closed', label: 'Završeni', badge: String(rows.length - active) }];
}

export { buildKindTabs, buildProgressRows, buildScopeTabs, countAwaiting, isProgressTab, resolveProgress, withProgress };
