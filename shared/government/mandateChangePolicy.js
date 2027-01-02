import { GENERAL_PARAM_LABELS } from '../military/generalOptions.js';
import { DEFENSE_PARAM_LABELS } from '../military/defenseOptions.js';
import { PREMIER_PARAM_LABELS } from './premierOptions.js';
import { FINANCE_PARAM_LABELS } from './financeOptions.js';
import { FOREIGN_PARAM_LABELS } from './foreignOptions.js';
import { EDUCATION_PARAM_LABELS } from './educationFocusPolicy.js';

// Istorija izmjena mandata (REQ-SW-375): koja polja opcije su promijenjena i ko je mijenjao.
const MANDATE_ACTORS = Object.freeze({
  gm: 'GM',
  player: 'Igrač',
  premier: 'Premijer',
  defense: 'Ministar odbrane',
  interior: 'Ministar unutrašnjih poslova'
});

const FIELD_LABELS = Object.freeze({
  ...GENERAL_PARAM_LABELS,
  ...DEFENSE_PARAM_LABELS,
  ...PREMIER_PARAM_LABELS,
  ...FINANCE_PARAM_LABELS,
  ...FOREIGN_PARAM_LABELS,
  ...EDUCATION_PARAM_LABELS,
  enabled: 'Uključeno',
  premierMayTune: 'Premijer smije mijenjati',
  style: 'Stil rada',
  budgetSharePercent: 'Najviše % kase',
  reserve: 'Rezerva',
  skipOccupied: 'Preskače okupirane gradove',
  investSurplus: 'Troši i višak',
  skipUprisingRisk: 'Preskače gradove sa rizikom ustanka',
  uprisingRiskPercent: 'Prag rizika ustanka',
  priorityCityIds: 'Prioritetni gradovi',
  excludedCityIds: 'Isključeni gradovi',
  goals: 'Ciljevi',
  maxPerFactory: 'Najviše po fabrici',
  maxNewFactoryCost: 'Najviše za novu fabriku',
  maxPerCity: 'Najviše po gradu',
  maxPerUniversity: 'Najviše po univerzitetu'
});

const CHANGES_KEPT = 50;

function isScalar(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

function fieldChange(field, from, to) {
  const scalar = isScalar(from) && isScalar(to);
  return { field, label: FIELD_LABELS[field] ?? field, from: scalar ? from : null, to: scalar ? to : null };
}

// before/after = { enabled, params }; vraca listu izmijenjenih polja (prazna kada nema izmjene).
function describeMandateChange(before, after) {
  const changes = [];
  if (Boolean(before?.enabled) !== Boolean(after?.enabled)) changes.push(fieldChange('enabled', Boolean(before?.enabled), Boolean(after?.enabled)));
  const left = before?.params ?? {};
  const right = after?.params ?? {};
  const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].filter((key) => key !== 'enabled');
  keys.forEach((key) => {
    if (JSON.stringify(left[key]) !== JSON.stringify(right[key])) changes.push(fieldChange(key, left[key] ?? null, right[key] ?? null));
  });
  return changes;
}

function formatChangeValue(value) {
  if (value === true) return 'da';
  if (value === false) return 'ne';
  return value === null || value === undefined ? '' : String(value);
}

function describeChangeEntry(change) {
  if (change.from === null && change.to === null) return `${change.label} izmijenjeno`;
  return `${change.label}: ${formatChangeValue(change.from)} -> ${formatChangeValue(change.to)}`;
}

function resolveActorLabel(actor) {
  return MANDATE_ACTORS[actor] ?? actor;
}

export { CHANGES_KEPT, MANDATE_ACTORS, describeChangeEntry, describeMandateChange, resolveActorLabel };
