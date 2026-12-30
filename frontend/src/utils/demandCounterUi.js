import { MAX_MEMBER_ARMY_LIMIT } from '../../../shared/confederation/memberRulesPolicy.js';
import { expandsRights } from '../../../shared/confederation/rightsExpansionPolicy.js';
import { UNIVERSITY_CONTROL_ORDER, resolveUniversityControl } from '../../../shared/confederation/universityControlPolicy.js';
import { resolveForeignAutonomy } from '../../../shared/confederation/foreignAutonomyPolicy.js';
import { normalizeWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';
import { compareMemberDemand } from './confederationDeskUi.js';
import { weaponLimitFields } from './confederationRulesUi.js';

// Kontraponuda na zahtjev republike (REQ-SW-1501): doprinos i svako traženo pravo mijenjaju se zasebno.
// Prava koja republika ne traži ostaju kakva jesu. rights = važeća prava; null dok nisu poznata.
const numberOrNull = (value) => (value === null || value === undefined ? null : Number(value));
const isPercentValid = (value) => value !== '' && value !== undefined && value !== null && Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 100;

function buildCounterTerms(payload = {}, rights = null) {
  const requested = numberOrNull(payload.contributionPercent);
  const current = numberOrNull(rights?.contributionPercent ?? payload.currentContributionPercent);
  const keys = compareMemberDemand(rights ?? {}, { ...payload, contributionPercent: null })
    .filter((row) => !rights || row.current !== row.requested).map(({ key }) => key);
  const asked = { ...rights, ...payload.rules };
  return {
    keys, requested, current, rights,
    asked: payload.rules ?? null,
    hasContribution: requested !== null || current !== null,
    initial: {
      percent: String(requested ?? current ?? ''),
      unAllowed: Boolean(asked.unAllowed),
      armyAllowed: Boolean(asked.armyAllowed),
      armyLimit: asked.armyLimit === null || asked.armyLimit === undefined ? '' : String(asked.armyLimit),
      weapons: weaponLimitFields({ ...asked, weaponLimits: asked.weaponLimits ? { ...rights?.weaponLimits, ...asked.weaponLimits } : null }),
      universityControl: resolveUniversityControl(asked),
      foreignAutonomy: resolveForeignAutonomy(asked)
    }
  };
}

function readRules({ keys, rights }, values, weapons) {
  const rules = {};
  if (keys.includes('un')) rules.unAllowed = values.unAllowed;
  if (keys.includes('army')) {
    rules.armyAllowed = values.armyAllowed;
    rules.armyLimit = values.armyAllowed && values.armyLimit !== '' ? Number(values.armyLimit) : null;
  }
  if (keys.includes('weapons')) rules.weaponLimits = weapons.limits;
  // Bez vojske nema ni novih limita po tipu: ostaje ono što već važi.
  if (rules.armyAllowed === false) rules.weaponLimits = rights?.weaponLimits ?? null;
  if (keys.includes('universities')) rules.universityControl = values.universityControl;
  if (keys.includes('foreign')) rules.foreignAutonomy = values.foreignAutonomy;
  return Object.keys(rules).length ? rules : null;
}

const raisesUniversity = (before, after) => UNIVERSITY_CONTROL_ORDER.indexOf(resolveUniversityControl(after)) > UNIVERSITY_CONTROL_ORDER.indexOf(resolveUniversityControl(before));

// Vraća { extras, error }: extras je tijelo odgovora { contributionPercent?, rules? }.
function readCounter(terms, draft = {}) {
  const values = { ...terms.initial, ...draft };
  if (terms.hasContribution && !isPercentValid(values.percent)) return { error: 'Doprinos je cijeli broj od 0 do 100.' };
  const army = terms.keys.includes('army') && values.armyAllowed && values.armyLimit !== '';
  if (army && !(Number.isInteger(Number(values.armyLimit)) && Number(values.armyLimit) >= 0 && Number(values.armyLimit) <= MAX_MEMBER_ARMY_LIMIT)) {
    return { error: `Limit vojnika je cijeli broj od 0 do ${MAX_MEMBER_ARMY_LIMIT.toLocaleString('sr-RS')} (prazno = bez ograničenja).` };
  }
  const weapons = normalizeWeaponLimits(values.weapons);
  if (terms.keys.includes('weapons') && weapons.error) return { error: weapons.error };
  const percent = terms.hasContribution ? Number(values.percent) : null;
  const rules = readRules(terms, values, weapons);
  const givesRights = rules && (!terms.rights || expandsRights(terms.rights, { ...terms.rights, ...rules }) || raisesUniversity(terms.rights, { ...terms.rights, ...rules }));
  if (!givesRights && percent !== null && terms.current !== null && percent >= terms.current) {
    return { error: 'Ova ponuda ne daje republici ništa. Popusti u nečemu ili izaberi „Odbij“.' };
  }
  return {
    error: '',
    extras: {
      ...(percent === null || (terms.requested === null && percent === terms.current) ? {} : { contributionPercent: percent }),
      ...(rules ? { rules } : {})
    }
  };
}

export { buildCounterTerms, isPercentValid, readCounter };
