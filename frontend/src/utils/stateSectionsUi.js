// Okvir "Moje države" (REQ-SW-621, REQ-SW-956): sekcije grupisane u vodoravnoj navigaciji ispod zaglavlja.
// Kljucevi sekcija su vrijednosti ?tab= (stari linkovi rade; education vodi na Narod).

const SECTION_GROUPS = Object.freeze([
  { key: 'command', label: 'Komanda' },
  { key: 'state', label: 'Država' },
  { key: 'territory', label: 'Teritorija' },
  { key: 'force', label: 'Sila' }
]);

const LEGACY_SECTION_ALIASES = Object.freeze({ education: 'people' });
const MAX_SHORTCUTS = 9;

function count(value) {
  return Array.isArray(value) ? value.length : Number(value) || 0;
}

// Sekcije koje drzava ima, redom prikaza; badge = broj, alert = kratak razlog upozorenja.
// Clanica KF (REQ-SW-651): samo Ekonomija — pregled raspodjele i tokova, bez upravljanja.
function buildStateSections({
  state, cities = [], factories = [], armies = [], education = null, openCount = 0, settlementAfter = null,
  canUseGmTools = false, memberOfConfederation = false
}) {
  if (memberOfConfederation) {
    return [{
      key: 'economy',
      group: 'state',
      label: 'Ekonomija',
      icon: 'coins',
      badge: null,
      alert: settlementAfter !== null && settlementAfter < 0 ? 'Budžet poslije obračuna je u minusu' : '',
      shortcut: '1'
    }];
  }
  const isUn = Boolean(state?.isUnEntity);
  const educationRisk = Boolean(education?.gdp?.isRisk || education?.knowledge?.isRisk);
  const canManage = canUseGmTools && Boolean(state?.canManage || state?.canChangeCapital) && count(cities) > 0;
  const sections = [
    { key: 'overview', group: 'command', label: 'Pregled', icon: 'overview', badge: openCount > 0 ? openCount : null, alert: openCount > 0 ? 'Ima otvorenih stavki' : '' },
    state?.canManage && state?.isExile ? { key: 'uprising', group: 'command', label: 'Ustanak', icon: 'uprising', alert: 'Država je u egzilu' } : null,
    { key: 'economy', group: 'state', label: 'Ekonomija', icon: 'coins', alert: settlementAfter !== null && settlementAfter < 0 ? 'Budžet poslije obračuna je u minusu' : '' },
    isUn ? null : { key: 'government', group: 'state', label: 'Vlada', icon: 'government' },
    { key: 'people', group: 'state', label: 'Narod', icon: 'people', alert: educationRisk ? 'Rizik odliva mozgova' : '' },
    isUn ? null : { key: 'science', group: 'state', label: 'Nauka', icon: 'universities' },
    { key: 'cities', group: 'territory', label: 'Gradovi', icon: 'cities', badge: count(cities), alert: Number(state?.occupiedCityCount) > 0 ? 'Ima okupiranih gradova' : '' },
    { key: 'factories', group: 'territory', label: 'Fabrike', icon: 'factories', badge: count(factories), alert: Number(state?.decliningFactoryCount) > 0 ? 'Neke fabrike padaju nivo' : '' },
    canManage ? { key: 'manage', group: 'territory', label: 'Upravljanje', icon: 'manage' } : null,
    { key: 'armies', group: 'force', label: 'Ministarstvo odbrane', icon: 'armies', badge: count(armies), shortLabel: 'MO' },
    isUn ? null : { key: 'relations', group: 'force', label: 'Odnosi', icon: 'relations' }
  ].filter(Boolean);
  return sections.map((section, index) => ({
    badge: null,
    alert: '',
    ...section,
    shortcut: index < MAX_SHORTCUTS ? String(index + 1) : null
  }));
}

// Grupe sa svojim sekcijama (prazne grupe se ne prikazuju).
function groupStateSections(sections) {
  return SECTION_GROUPS.map((group) => ({ ...group, items: sections.filter((section) => section.group === group.key) }))
    .filter((group) => group.items.length > 0);
}

function resolveActiveSection(requested, sections) {
  const key = LEGACY_SECTION_ALIASES[requested] ?? requested;
  if (sections.some((section) => section.key === key)) return key;
  return sections[0]?.key ?? 'overview';
}

// Prethodna / sljedeca sekcija (kruzno) za [ ] i strelice u navigaciji.
function resolveAdjacentSection(sections, activeKey, step) {
  if (!sections.length) return null;
  const index = Math.max(0, sections.findIndex((section) => section.key === activeKey));
  return sections[(index + step + sections.length) % sections.length].key;
}

// Precice sekcija: Alt+1..9 (bez Alt cifre pripadaju ljusci igre) i [ / ] za prethodnu / sljedecu.
// Cifra se cita i iz event.code (DigitN), jer Alt na nekim rasporedima tastature mijenja event.key.
function resolveSectionShortcut({ key, code = '', altKey = false, ctrlKey = false, metaKey = false }, sections, activeKey) {
  if (ctrlKey || metaKey) return null;
  if (altKey) {
    const digit = /^Digit([1-9])$/.exec(code)?.[1] ?? (/^[1-9]$/.test(key) ? key : null);
    return digit ? sections.find((section) => section.shortcut === digit)?.key ?? null : null;
  }
  if (key === '[') return resolveAdjacentSection(sections, activeKey, -1);
  if (key === ']') return resolveAdjacentSection(sections, activeKey, 1);
  return null;
}

function findSection(sections, key) {
  return sections.find((section) => section.key === key) ?? null;
}

function findSectionGroup(section) {
  return SECTION_GROUPS.find((group) => group.key === section?.group) ?? null;
}

export {
  LEGACY_SECTION_ALIASES,
  SECTION_GROUPS,
  buildStateSections,
  findSection,
  findSectionGroup,
  groupStateSections,
  resolveActiveSection,
  resolveAdjacentSection,
  resolveSectionShortcut
};
