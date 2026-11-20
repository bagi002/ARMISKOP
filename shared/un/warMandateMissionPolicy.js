// Tip misije mandata UN vojske (REQ-SW-556): sta AI smije da radi uz istu stranu rata.
const UN_WAR_MANDATE_MISSION_MODES = Object.freeze([
  {
    key: 'full_support',
    label: 'Puna podrska',
    hint: 'Napada protivnike na odobrenoj strani rata (osvajanje teritorije).'
  },
  {
    key: 'restore_territory',
    label: 'Samo povrat teritorije',
    hint: 'Samo oslobadja zvanicne gradove strane koju podrzava; ne napada neprijateljsku maticnu teritoriju.'
  },
  {
    key: 'defend_only',
    label: 'Samo odbrana',
    hint: 'Brani i drzi liniju; bez napada i bez oslobadjanja.'
  }
]);

const UN_WAR_MANDATE_MISSION_MODE_KEYS = Object.freeze(UN_WAR_MANDATE_MISSION_MODES.map((mode) => mode.key));
const DEFAULT_UN_WAR_MANDATE_MISSION_MODE = 'full_support';

function normalizeWarMandateMissionMode(value) {
  const key = String(value ?? DEFAULT_UN_WAR_MANDATE_MISSION_MODE);
  return UN_WAR_MANDATE_MISSION_MODE_KEYS.includes(key) ? key : DEFAULT_UN_WAR_MANDATE_MISSION_MODE;
}

function describeWarMandateMissionMode(mode) {
  const entry = UN_WAR_MANDATE_MISSION_MODES.find((item) => item.key === mode);
  return entry?.label ?? mode;
}

export {
  DEFAULT_UN_WAR_MANDATE_MISSION_MODE,
  UN_WAR_MANDATE_MISSION_MODES,
  UN_WAR_MANDATE_MISSION_MODE_KEYS,
  describeWarMandateMissionMode,
  normalizeWarMandateMissionMode
};
