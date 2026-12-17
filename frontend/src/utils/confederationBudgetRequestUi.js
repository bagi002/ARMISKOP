import { BUDGET_COMPLIANCE, REQUEST_POTS, describeFactors } from '../../../shared/confederation/index.js';

// Prikaz budzetskih zahtjeva KF republikama na Ekonomiji KF (REQ-SW-878, Issue #345).
const POT_OPTIONS = Object.freeze([
  { key: 'infrastructure', label: 'Infrastruktura' },
  { key: 'industry', label: 'Fabrike' },
  { key: 'education', label: 'Obrazovanje i univerziteti' }
]);

const STATUS_LABELS = Object.freeze({
  pending: { label: 'Ceka odgovor', tone: 'blue' },
  confirmed: { label: 'Prihvacen', tone: 'green' },
  rejected: { label: 'Oglusila se', tone: 'red' },
  expired: { label: 'Istekao bez odgovora', tone: 'red' },
  failed: { label: 'Nije izvrsen', tone: 'neutral' }
});

const COMPLIANCE_LABELS = Object.freeze({
  fulfilled: { label: 'Ispunjen', tone: 'green' },
  partial: { label: 'Djelimicno', tone: 'gold' },
  unfulfilled: { label: 'Neispunjen', tone: 'red' },
  void: { label: 'Otpao', tone: 'neutral' }
});

function describeStatus(request) {
  return STATUS_LABELS[request?.status] ?? { label: 'Nema zahtjeva', tone: 'neutral' };
}

// Ishod provjere ispunjenja ili kada ce se provjeriti.
function describeCompliance(request) {
  if (!request) return { label: '—', tone: 'neutral', hint: '' };
  const result = request.compliance;
  if (result?.result && COMPLIANCE_LABELS[result.result]) {
    const shares = result.baseline === undefined ? '' : `${result.baseline}% → ${result.current}% (trazeno +${result.required}, cilj ${result.target}%)`;
    const delta = result.relationDelta ? `, odnos ${result.relationDelta > 0 ? '+' : ''}${result.relationDelta}` : '';
    return { ...COMPLIANCE_LABELS[result.result], hint: `${shares}${delta}` };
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

const BUDGET_REQUEST_RULES_NOTE = `Republika koja prihvati zahtjev daje vecu tezinu trazenim kasama (odnos +2). Poslije jednog budzetskog `
  + `ciklusa republike KF provjerava raspodjelu: udio trazenih kasa mora porasti bar ${BUDGET_COMPLIANCE.raisePerPot} poen po kasi `
  + `(ili vec dostici ciljni nivo). Ispunjeno +${BUDGET_COMPLIANCE.relation.fulfilled}, djelimicno ${BUDGET_COMPLIANCE.relation.partial}, `
  + `neispunjeno ${BUDGET_COMPLIANCE.relation.unfulfilled}; oglusivanje -3. Svako oglusivanje zaredom dodaje jos `
  + `${BUDGET_COMPLIANCE.streakStep} (najvise ${BUDGET_COMPLIANCE.streakStep * BUDGET_COMPLIANCE.streakMaxSteps}).`;

export {
  BUDGET_REQUEST_RULES_NOTE, POT_OPTIONS, buildPotDrafts, describeCompliance, describePots, describeRequestFactors, describeShares,
  describeStatus, togglePot
};
