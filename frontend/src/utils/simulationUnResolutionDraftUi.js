import { createEmptyMeasureDraft } from './simulationUnMeasureUi';

// Nacrt rezolucije (REQ-SW-203): vrsta govori samo o odnosu prema ranijim rezolucijama,
// a pravila, mere i mandat UN vojske su odredbe iste rezolucije.
const unResolutionKindOptions = [
  { value: 'new', label: 'Nova rezolucija', hint: 'Uvodi odredbe; ne dira postojeće rezolucije.' },
  { value: 'amendment', label: 'Izmjena postojećih', hint: 'Izabrane rezolucije prestaju da važe, a od usvajanja važe samo odredbe ove rezolucije.' },
  { value: 'repeal', label: 'Ukidanje', hint: 'Izabrane rezolucije prestaju da važe; ukidanje nema odredbi.' }
];

// Cilj pravila (REQ-SW-204): sve clanice ili izabrane clanice; sankcije nemaju cilj.
function createEmptyRuleTarget() {
  return { scope: 'global', stateIds: [] };
}

function createEmptyClauseState() {
  return {
    enabled: [],
    targets: {},
    values: {
      market_embargo: true,
      category_embargo: [],
      un_tax: '',
      budget_fine: '',
      army_points_limit: '',
      territory_limit: '',
      category_quantity_limit: {}
    }
  };
}

function createDefaultResolutionDraft() {
  return {
    title: '',
    description: '',
    proposerStateId: '',
    resolutionKind: 'new',
    supersedesResolutionIds: [],
    measures: [],
    warMandate: { enabled: false, warId: '', side: '', missionMode: 'defend_only' },
    peacekeepingMission: { enabled: false, durationTurns: 12, warId: '' },
    imfLoanIds: [],
    clauses: {
      restriction: createEmptyClauseState(),
      limit: createEmptyClauseState(),
      sanction: createEmptyClauseState()
    }
  };
}

function setResolutionKind(draft, resolutionKind) {
  return { ...draft, resolutionKind, supersedesResolutionIds: resolutionKind === 'new' ? [] : draft.supersedesResolutionIds };
}

function toggleSupersededResolution(draft, resolutionId) {
  const key = String(resolutionId);
  const ids = draft.supersedesResolutionIds.includes(key)
    ? draft.supersedesResolutionIds.filter((id) => id !== key)
    : [...draft.supersedesResolutionIds, key];
  return { ...draft, supersedesResolutionIds: ids };
}

let measureKeySequence = 0;

function addResolutionMeasure(draft, measureType) {
  measureKeySequence += 1;
  return { ...draft, measures: [...draft.measures, { ...createEmptyMeasureDraft(), measureType, key: `m${measureKeySequence}` }] };
}

function updateResolutionMeasure(draft, key, patch) {
  return { ...draft, measures: draft.measures.map((measure) => (measure.key === key ? { ...measure, ...patch } : measure)) };
}

function removeResolutionMeasure(draft, key) {
  return { ...draft, measures: draft.measures.filter((measure) => measure.key !== key) };
}

function setWarMandateDraft(draft, patch) {
  return { ...draft, warMandate: { ...draft.warMandate, ...patch } };
}

function setPeacekeepingDraft(draft, patch) {
  return { ...draft, peacekeepingMission: { ...draft.peacekeepingMission, ...patch } };
}

function hasProvisions(draft) {
  return draft.resolutionKind !== 'repeal';
}

function resolveRuleTarget(draft, kind, ruleType) {
  return draft.clauses[kind].targets?.[ruleType] ?? createEmptyRuleTarget();
}

function setRuleTarget(draft, kind, ruleType, patch) {
  const clauseState = draft.clauses[kind];
  const target = { ...resolveRuleTarget(draft, kind, ruleType), ...patch };
  return {
    ...draft,
    clauses: { ...draft.clauses, [kind]: { ...clauseState, targets: { ...clauseState.targets, [ruleType]: target } } }
  };
}

function countDraftProvisions(draft) {
  if (!hasProvisions(draft)) return 0;
  const ruleCount = Object.values(draft.clauses).reduce((sum, clauseState) => sum + clauseState.enabled.length, 0);
  return ruleCount + draft.measures.length + (draft.warMandate.enabled ? 1 : 0)
    + (draft.peacekeepingMission?.enabled ? 1 : 0) + draft.imfLoanIds.length;
}

// Odobravanje predloga MMF kredita je jednokratna odredba rezolucije (REQ-SW-257).
function toggleImfLoan(draft, loanId) {
  const key = String(loanId);
  const ids = draft.imfLoanIds.includes(key) ? draft.imfLoanIds.filter((id) => id !== key) : [...draft.imfLoanIds, key];
  return { ...draft, imfLoanIds: ids };
}

export {
  addResolutionMeasure,
  countDraftProvisions,
  createDefaultResolutionDraft,
  resolveRuleTarget,
  setRuleTarget,
  hasProvisions,
  removeResolutionMeasure,
  setResolutionKind,
  setPeacekeepingDraft,
  setWarMandateDraft,
  toggleImfLoan,
  toggleSupersededResolution,
  unResolutionKindOptions,
  updateResolutionMeasure
};
