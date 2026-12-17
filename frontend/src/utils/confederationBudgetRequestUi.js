import { BUDGET_COMPLIANCE, POT_NAMES, REQUEST_POTS, describeFactors } from '../../../shared/confederation/index.js';

// Prikaz budzetskih preporuka KF republikama na Ekonomiji KF i republike (REQ-SW-878, REQ-SW-880, Issue #345/#351).
const POT_OPTIONS = Object.freeze([
  { key: 'infrastructure', label: 'Infrastruktura' },
  { key: 'industry', label: 'Fabrike' },
  { key: 'education', label: 'Obrazovanje i univerziteti' }
]);

// Stari zahtjevi (prije #351) mogu imati odgovor; nove preporuke su uvijek samo poslate.
const STATUS_LABELS = Object.freeze({
  pending: { label: 'Poslata', tone: 'blue' },
  confirmed: { label: 'Poslata', tone: 'blue' },
  rejected: { label: 'Poslata (stari zahtjev odbijen)', tone: 'neutral' },
  expired: { label: 'Poslata (stari zahtjev istekao)', tone: 'neutral' },
  failed: { label: 'Nije poslata', tone: 'neutral' }
});

const COMPLIANCE_LABELS = Object.freeze({
  fulfilled: { label: 'Slijedi', tone: 'green' },
  partial: { label: 'Djelimicno', tone: 'gold' },
  unfulfilled: { label: 'Ne slijedi', tone: 'red' },
  void: { label: 'Zamijenjena', tone: 'neutral' }
});

function describeStatus(request) {
  return STATUS_LABELS[request?.status] ?? { label: 'Nema preporuke', tone: 'neutral' };
}

// Ishod provjere ispunjenja ili kada ce se provjeriti.
function describeCompliance(request) {
  if (!request) return { label: '—', tone: 'neutral', hint: '' };
  const result = request.compliance;
  if (result?.result && COMPLIANCE_LABELS[result.result]) {
    const shares = result.baseline === undefined ? '' : `${result.baseline}% → ${result.current}% (preporuka ${result.target}%)`;
    return { ...COMPLIANCE_LABELS[result.result], hint: shares };
  }
  if (request.status === 'confirmed' && request.checkTurn !== null) return { label: `Provjera u potezu ${request.checkTurn}`, tone: 'blue', hint: '' };
  return { label: '—', tone: 'neutral', hint: '' };
}

function describePots(pots) {
  return (pots ?? []).map((pot) => POT_OPTIONS.find((option) => option.key === pot)?.label ?? pot).join(', ');
}

function describeRequestFactors(request) {
  return request?.factors ? describeFactors(request.factors) : '';
}

// Udio trazenih kasa u raspodjeli republike (infrastruktura / fabrike / obrazovanje).
function describeShares(shares) {
  return POT_OPTIONS.map((option) => `${option.label.split(' ')[0]} ${Number(shares?.[option.key] ?? 0)}%`).join(' · ');
}

function buildPotDrafts(members) {
  return Object.fromEntries((members ?? []).map((member) => [member.stateId, [...(member.recommendedPots ?? [])]]));
}

function togglePot(selected, pot) {
  const next = selected.includes(pot) ? selected.filter((entry) => entry !== pot) : [...selected, pot];
  return REQUEST_POTS.filter((entry) => next.includes(entry));
}

const BUDGET_REQUEST_RULES_NOTE = 'Preporuka samo obavjestava republiku koliko KF smanjuje svoja ulaganja i koliko budzeta '
  + 'KF preporucuje po kasama; republika je ne prihvata niti odbija i nema posljedica na odnos. AI premijer republike je '
  + `uvazava dok vazi. Poslije jednog ciklusa KF samo biljezi da li republika slijedi preporuku (rast bar ${BUDGET_COMPLIANCE.raisePerPot} `
  + 'poen po kasi ili preporuceni nivo).';

// Smanjenja ulaganja KF kao kratke oznake: "Infrastruktura -75%".
function describeKfCutChips(kfCuts) {
  return (kfCuts?.cuts ?? []).map((cut) => {
    const name = POT_NAMES[cut.pot] ?? cut.pot;
    return { key: cut.pot, label: `${name.charAt(0).toUpperCase()}${name.slice(1)} −${cut.percent}%` };
  });
}

function formatShareDelta(delta) {
  if (!delta) return '—';
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

// Kratak opis promjena preporuke za tabele: "infrastruktura 15→21%, fabrike 20→27%".
function describeRecommendationChanges(rows) {
  const changed = (rows ?? []).filter((row) => row.delta !== 0);
  return changed.length ? changed.map((row) => `${row.name} ${row.current}→${row.recommended}%`).join(', ') : 'bez promjene raspodjele';
}

export {
  BUDGET_REQUEST_RULES_NOTE, POT_OPTIONS, buildPotDrafts, describeCompliance, describeKfCutChips, describePots,
  describeRecommendationChanges, describeRequestFactors, describeShares, describeStatus, formatShareDelta, togglePot
};
