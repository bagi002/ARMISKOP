import {
  WEAPON_CATEGORY_LIMITS, resolveAbsoluteMaximum, resolveStandardMaximum
} from '../../../shared/weapons/weaponLimits.js';

// Granice na obrascu tendera (REQ-SW-1483, REQ-SW-1487): šta igra uopšte dozvoljava, a šta kompanije sada nude.
const CRITERIA_FIELDS = Object.freeze([
  { key: 'minAttack', stat: 'attack', label: 'Napad', error: 'Minimalni napad' },
  { key: 'minDefense', stat: 'defense', label: 'Odbrana', error: 'Minimalna odbrana' },
  { key: 'minHealth', stat: 'health', label: 'Zdravlje', error: 'Minimalno zdravlje' },
  { key: 'minPoints', stat: 'points', label: 'Poeni po jedinici', error: 'Minimum poena po jedinici' }
]);
const EPSILON = 1e-9;

// Zaokružuje se naniže, pa je prikazani maksimum uvijek dozvoljen unos.
function formatLimit(value) {
  if (value === null || value === undefined) return '–';
  return (Math.floor(Number(value) * 100 + 1e-6) / 100).toLocaleString('sr-RS', { maximumFractionDigits: 2 });
}

function buildLimitRows(category, limits) {
  if (!WEAPON_CATEGORY_LIMITS[category]) return [];
  const { best, reach } = limits ?? {};
  return [
    { key: 'absolute', label: 'Najviše moguće u igri', note: 'ne može se preći', values: resolveAbsoluteMaximum(category) },
    { key: 'standard', label: 'Granica bez doplate', note: 'svaki dio iznad nje košta 3–6 puta više', values: resolveStandardMaximum(category) },
    reach ? { key: 'reach', label: 'Kompanije sada mogu razviti', note: `${reach.companyName} · uravnotežen model`, values: reach } : null,
    best ? { key: 'best', label: 'Najjači model na tržištu', note: [best.name, best.companyName].filter(Boolean).join(' · '), values: best } : null
  ].filter(Boolean);
}

function readDemand(form) {
  return CRITERIA_FIELDS.map((field) => ({ ...field, value: form[field.key] === '' || form[field.key] === undefined ? null : Number(form[field.key]) }))
    .filter((field) => field.value !== null && Number.isFinite(field.value));
}

function exceeds(demand, ceiling) {
  return demand.filter((field) => field.value > Number(ceiling[field.stat]) + EPSILON);
}

function criteriaMaximumError(form, field) {
  if (!WEAPON_CATEGORY_LIMITS[form.category] || form[field.key] === '' || form[field.key] === undefined) return '';
  const maximum = resolveAbsoluteMaximum(form.category)[field.stat];
  return Number(form[field.key]) > maximum + EPSILON ? `Najviše ${formatLimit(maximum)} za ovu kategoriju.` : '';
}

const nameFields = (fields) => fields.map((field) => field.label.toLowerCase()).join(', ');

const meetsAny = (demand, models) => models.some((model) => exceeds(demand, model).length === 0);

// Šta traženi uslovi znače prije slanja: nemoguće, iznad znanja kompanija, preko granice ili samo poseban model.
function describeDemand(form, limits) {
  const demand = readDemand(form);
  if (demand.length === 0 || !WEAPON_CATEGORY_LIMITS[form.category]) return null;
  const impossible = exceeds(demand, resolveAbsoluteMaximum(form.category));
  if (impossible.length > 0) return { tone: 'red', text: `Nemoguć uslov: ${nameFields(impossible)}. Takav model ne može postojati.` };
  if (limits?.reach && !meetsAny(demand, limits.reach.designs) && !meetsAny(demand, limits.models)) {
    return { tone: 'gold', text: 'Kompanije sada ne mogu razviti takav model, pa ponuda neće biti dok im tehnologija ne poraste.' };
  }
  const overLimit = exceeds(demand, resolveStandardMaximum(form.category));
  if (overLimit.length > 0) return { tone: 'gold', text: `Preko granice: ${nameFields(overLimit)}. Model je moguć, ali su razvoj, izrada i ponuda znatno skuplji.` };
  if (limits && !meetsAny(demand, limits.models)) {
    return { tone: 'neutral', text: 'Na tržištu nema takvog modela. Kompanija ga može razviti za ovaj tender, uz skuplju ponudu, avans i duži rok.' };
  }
  return null;
}

// Doplata u ponudi: koliko je model preko granice i koliko mu je izrada zato skuplja.
function describeOverLimit(details) {
  const share = Number(details?.overLimitShare ?? 0);
  if (!(share > 0)) return '';
  return `Do ${Math.round(share * 100)} % preko granice · izrada ${Math.round(Number(details.overLimitSurcharge ?? 0) * 100)} % skuplja`;
}

export { CRITERIA_FIELDS, buildLimitRows, criteriaMaximumError, describeDemand, describeOverLimit, formatLimit };
