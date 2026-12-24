// Tip misije mandata UN vojske (REQ-SW-556): sta AI smije da radi uz istu stranu rata.
const UN_WAR_MANDATE_MISSION_MODES = Object.freeze([
  {
    key: 'full_support',
    label: 'Puna podrška',
    hint: 'Napada protivnike odobrene strane rata. Traži tešku povredu protivnika.'
  },
  {
    key: 'restore_territory',
    label: 'Samo povrat teritorije',
    hint: 'Samo oslobađa zvanične gradove strane koju podržava; ne napada neprijateljsku matičnu teritoriju. Traži tešku povredu protivnika.'
  },
  {
    key: 'defend_only',
    label: 'Samo odbrana',
    hint: 'Tampon zona: brani i drži liniju strane koju podržava; bez napada i bez oslobađanja.'
  }
]);

const UN_WAR_MANDATE_MISSION_MODE_KEYS = Object.freeze(UN_WAR_MANDATE_MISSION_MODES.map((mode) => mode.key));
const DEFENSIVE_UN_WAR_MANDATE_MISSION_MODE = 'defend_only';
// UN je podrazumijevano tampon zona (REQ-SW-782); napadacku misiju mora traziti sam predlagac.
const DEFAULT_UN_WAR_MANDATE_MISSION_MODE = DEFENSIVE_UN_WAR_MANDATE_MISSION_MODE;

function normalizeWarMandateMissionMode(value) {
  const key = String(value ?? DEFAULT_UN_WAR_MANDATE_MISSION_MODE);
  return UN_WAR_MANDATE_MISSION_MODE_KEYS.includes(key) ? key : DEFAULT_UN_WAR_MANDATE_MISSION_MODE;
}

function describeWarMandateMissionMode(mode) {
  const entry = UN_WAR_MANDATE_MISSION_MODES.find((item) => item.key === mode);
  return entry?.label ?? mode;
}

export {
  DEFENSIVE_UN_WAR_MANDATE_MISSION_MODE,
  DEFAULT_UN_WAR_MANDATE_MISSION_MODE,
  UN_WAR_MANDATE_MISSION_MODES,
  UN_WAR_MANDATE_MISSION_MODE_KEYS,
  describeWarMandateMissionMode,
  normalizeWarMandateMissionMode
};
