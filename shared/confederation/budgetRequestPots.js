import { UNIVERSITY_CONTROL } from './universityControlPolicy.js';

// Kase koje KF moze traziti od republike u budzetskom zahtjevu (REQ-SW-873, REQ-SW-875, Issue #345).
// Infrastruktura i fabrike su osnovni zahtjev (REQ-SW-856); obrazovanje i univerziteti se dodaju po preporuci.
const REQUEST_POTS = Object.freeze(['infrastructure', 'industry', 'education']);
const DEFAULT_REQUEST_POTS = Object.freeze(['infrastructure', 'industry']);

const REQUEST_POT_LABELS = Object.freeze({
  infrastructure: 'infrastrukturu',
  industry: 'fabrike',
  education: 'obrazovanje i univerzitete'
});

// Faktor obrazovanja = 1 + pojacanje x zadrzani udio. Sto vise republika sama vodi univerzitete, veca preporuka;
// kad univerzitete usmjerava KF, obrazovanje se ne preporucuje (ali KF ga moze rucno traziti, slabije).
const EDUCATION_BOOST = Object.freeze({
  [UNIVERSITY_CONTROL.AUTONOMOUS]: 0.6,
  [UNIVERSITY_CONTROL.GUIDED]: 0.4,
  [UNIVERSITY_CONTROL.FEDERAL]: 0.2
});
// Republika bez univerziteta dobija dodatnu preporuku: stednja za prvi univerzitet (REQ-SW-736).
const NO_UNIVERSITY_BONUS = 0.2;

function educationNote(control, universityCount, kfPaid) {
  if (!universityCount) return 'republika nema univerzitet: KF preporucuje da stedi za prvi univerzitet u kasi Obrazovanje';
  const upkeep = kfPaid ? ` (${kfPaid} odrzava KF)` : '';
  if (control === UNIVERSITY_CONTROL.FEDERAL) {
    return `univerzitete (${universityCount}${upkeep}) usmjerava KF, pa obrazovanje uglavnom ostaje na KF`;
  }
  if (control === UNIVERSITY_CONTROL.AUTONOMOUS) {
    return `univerziteti (${universityCount}${upkeep}) su autonomni: KF preporucuje da ih republika sama finansira`;
  }
  return `univerziteti (${universityCount}${upkeep}) rade po smjernicama KF: KF preporucuje da republika vise ulaze u obrazovanje`;
}

// { recommended, boost, note } za kasu Obrazovanje u zahtjevu republici.
function recommendEducation({ universityControl = UNIVERSITY_CONTROL.GUIDED, universityCount = 0, kfPaidUniversities = 0 } = {}) {
  const control = EDUCATION_BOOST[universityControl] === undefined ? UNIVERSITY_CONTROL.GUIDED : universityControl;
  const count = Math.max(0, Number(universityCount) || 0);
  const bonus = count ? 0 : NO_UNIVERSITY_BONUS;
  return {
    recommended: control !== UNIVERSITY_CONTROL.FEDERAL || count === 0,
    boost: Math.round((EDUCATION_BOOST[control] + bonus) * 100) / 100,
    note: educationNote(control, count, Math.max(0, Number(kfPaidUniversities) || 0))
  };
}

// Rucni izbor kasa: { pots } ili { error }.
function normalizeRequestPots(pots) {
  if (!Array.isArray(pots) || !pots.length) return { error: 'Izaberi bar jednu kasu koju republika treba da preuzme.' };
  const unknown = pots.find((pot) => !REQUEST_POTS.includes(pot));
  if (unknown) return { error: `Kasa ${unknown} se ne moze traziti od republike.` };
  return { pots: REQUEST_POTS.filter((pot) => pots.includes(pot)) };
}

// Preporucene kase: infrastruktura i fabrike, plus obrazovanje kada ga preporuka trazi.
function recommendRequestPots(education) {
  return education?.recommended ? [...DEFAULT_REQUEST_POTS, 'education'] : [...DEFAULT_REQUEST_POTS];
}

function describeRequestPots(pots) {
  const labels = (pots?.length ? pots : DEFAULT_REQUEST_POTS).map((pot) => REQUEST_POT_LABELS[pot] ?? pot);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} i ${labels[labels.length - 1]}` : labels[0];
}

export {
  DEFAULT_REQUEST_POTS, EDUCATION_BOOST, NO_UNIVERSITY_BONUS, REQUEST_POTS, REQUEST_POT_LABELS,
  describeRequestPots, normalizeRequestPots, recommendEducation, recommendRequestPots
};
