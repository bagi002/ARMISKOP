// Struka i sklonost inženjera (REQ-SW-1590). Dobijaju se diplomom i ne mijenjaju se.
const ENGINEER_PROFESSIONS = Object.freeze([
  Object.freeze({ key: 'industry', label: 'Industrija' }),
  Object.freeze({ key: 'construction', label: 'Gradnja' }),
  Object.freeze({ key: 'energy', label: 'Energetika' }),
  Object.freeze({ key: 'medicine', label: 'Medicina' }),
  Object.freeze({ key: 'computing', label: 'Računarstvo' }),
  Object.freeze({ key: 'military', label: 'Vojna tehnika' })
]);

const ENGINEER_PREFERENCES = Object.freeze([
  Object.freeze({ key: 'practice', label: 'Praksa' }),
  Object.freeze({ key: 'science', label: 'Nauka' }),
  Object.freeze({ key: 'development', label: 'Razvoj' })
]);

const PROFESSION_KEYS = Object.freeze(ENGINEER_PROFESSIONS.map((entry) => entry.key));
const PREFERENCE_KEYS = Object.freeze(ENGINEER_PREFERENCES.map((entry) => entry.key));

// Van struke inženjer radi 60 % (REQ-052); mjesto bez struke (fabrika) struku ne gleda.
const OFF_PROFESSION_FACTOR = 0.6;

const labelOf = (list, key) => list.find((entry) => entry.key === key)?.label ?? null;
const professionLabel = (key) => labelOf(ENGINEER_PROFESSIONS, key);
const preferenceLabel = (key) => labelOf(ENGINEER_PREFERENCES, key);

function resolveProfessionFactor(placeProfession, engineerProfession) {
  return !placeProfession || placeProfession === engineerProfession ? 1 : OFF_PROFESSION_FACTOR;
}

// Dopuna postojećih partija: redni broj inženjera u partiji daje svih 18 parova ravnomjerno i uvijek isto.
function traitsByOrdinal(ordinal) {
  return {
    profession: PROFESSION_KEYS[ordinal % PROFESSION_KEYS.length],
    preference: PREFERENCE_KEYS[Math.floor(ordinal / PROFESSION_KEYS.length) % PREFERENCE_KEYS.length]
  };
}

const rollPreference = (random) => PREFERENCE_KEYS[Math.min(PREFERENCE_KEYS.length - 1, Math.floor(random() * PREFERENCE_KEYS.length))];

export {
  ENGINEER_PREFERENCES,
  ENGINEER_PROFESSIONS,
  OFF_PROFESSION_FACTOR,
  PREFERENCE_KEYS,
  PROFESSION_KEYS,
  preferenceLabel,
  professionLabel,
  resolveProfessionFactor,
  rollPreference,
  traitsByOrdinal
};
