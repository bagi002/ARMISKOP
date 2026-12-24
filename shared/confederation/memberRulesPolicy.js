import { DEFAULT_MEMBER_STANCE, describeMemberStance, normalizeMemberStance } from './memberStancePolicy.js';
import { describeWeaponLimits, normalizeWeaponLimits } from './weaponLimitPolicy.js';
import { DEFAULT_UNIVERSITY_CONTROL, describeUniversityControl, normalizeUniversityControl } from './universityControlPolicy.js';
import { DEFAULT_FOREIGN_AUTONOMY, describeForeignAutonomy, normalizeForeignAutonomy } from './foreignAutonomyPolicy.js';

// Pravila konfederacije po republici (REQ-SW-611 / REQ-SW-668 / REQ-SW-669).
// unAllowed / armyAllowed / armyLimit / universityControl (REQ-SW-813) + kontinuum stava (powerBias, independenceDesire).
const LEGACY_ARMY_COUNT_MAX = 12;
const SOLDIERS_PER_LEGACY_ARMY = 5000;
const MAX_MEMBER_ARMY_LIMIT = 100000;
const DEFAULT_MEMBER_RULES = Object.freeze({
  unAllowed: true,
  armyAllowed: true,
  armyLimit: null,
  universityControl: DEFAULT_UNIVERSITY_CONTROL,
  foreignAutonomy: DEFAULT_FOREIGN_AUTONOMY,
  ...DEFAULT_MEMBER_STANCE
});

function normalizeArmyLimit(value) {
  if (value === undefined || value === null || value === '') return { limit: null };
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 0 || limit > MAX_MEMBER_ARMY_LIMIT) {
    return { error: `Limit vojnika je cijeli broj od 0 do ${MAX_MEMBER_ARMY_LIMIT.toLocaleString('sr-RS')} (prazno = bez ograničenja).` };
  }
  return { limit };
}

// Vraca { rules } ili { error }; nedostajuca polja su dozvoljena (podrazumijevano).
function normalizeMemberRules(raw = {}) {
  if (!raw || typeof raw !== 'object') return { error: 'Pravila članice su neispravna.' };
  const limit = normalizeArmyLimit(raw.armyLimit);
  if (limit.error) return limit;
  const stance = normalizeMemberStance(raw);
  if (stance.error) return stance;
  const weapons = normalizeWeaponLimits(raw.weaponLimits);
  if (weapons.error) return weapons;
  const university = normalizeUniversityControl(raw.universityControl);
  if (university.error) return university;
  const foreign = normalizeForeignAutonomy(raw.foreignAutonomy);
  if (foreign.error) return foreign;
  const armyAllowed = raw.armyAllowed === undefined ? true : Boolean(raw.armyAllowed);
  return {
    rules: {
      unAllowed: raw.unAllowed === undefined ? true : Boolean(raw.unAllowed),
      armyAllowed,
      armyLimit: armyAllowed ? limit.limit : null,
      // Izostavljeno polje znaci da se limiti po tipu ne mijenjaju (REQ-SW-754).
      ...(raw.weaponLimits === undefined ? {} : { weaponLimits: weapons.limits }),
      // Izostavljeno upravljanje univerzitetima se ne mijenja pri cuvanju (REQ-SW-813).
      ...(university.control === undefined ? {} : { universityControl: university.control }),
      // Izostavljena autonomija u spoljnim poslovima se ne mijenja pri cuvanju (REQ-SW-909).
      ...(foreign.autonomy === undefined ? {} : { foreignAutonomy: foreign.autonomy }),
      ...stance.stance
    }
  };
}

// Razlog zabrane vojske / rasta ljudstva ili null. soldierCount je ukupan broj vojnika (ili projekcija posle regrutacije).
// rules = null znaci da drzava nije clanica konfederacije.
function resolveArmyDenial(rules, soldierCount, confederationName = 'Konfederacija') {
  if (!rules) return null;
  if (!rules.armyAllowed) return `${confederationName} ne dozvoljava ovoj republici sopstvenu vojsku.`;
  if (rules.armyLimit !== null && rules.armyLimit !== undefined && Number(soldierCount) > Number(rules.armyLimit)) {
    return `${confederationName} dozvoljava ovoj republici najviše ${Number(rules.armyLimit).toLocaleString('sr-RS')} vojnika.`;
  }
  return null;
}

function resolveUnDenial(rules, confederationName = 'Konfederacija') {
  if (!rules || rules.unAllowed) return null;
  return `${confederationName} ne dozvoljava ovoj republici članstvo u UN.`;
}

function describeMemberRules(rules) {
  const value = rules ?? DEFAULT_MEMBER_RULES;
  const army = !value.armyAllowed
    ? 'bez vojske'
    : value.armyLimit === null
      ? 'vojska bez ograničenja'
      : `najviše ${Number(value.armyLimit).toLocaleString('sr-RS')} vojnika`;
  const universities = value.universityControl ? ` · ${describeUniversityControl(value.universityControl).short}` : '';
  const foreign = value.foreignAutonomy ? ` · ${describeForeignAutonomy(value.foreignAutonomy).short}` : '';
  return `${value.unAllowed ? 'smije u UN' : 'bez UN'} · ${army}${value.armyAllowed && value.weaponLimits ? ` · ${describeWeaponLimits(value.weaponLimits)}` : ''}${universities}${foreign} · ${describeMemberStance(value)}`;
}

function legacyArmyCountToSoldiers(limit) {
  const value = Number(limit);
  if (!Number.isInteger(value) || value <= 0 || value > LEGACY_ARMY_COUNT_MAX) return value;
  return value * SOLDIERS_PER_LEGACY_ARMY;
}

export {
  DEFAULT_MEMBER_RULES,
  LEGACY_ARMY_COUNT_MAX,
  MAX_MEMBER_ARMY_LIMIT,
  SOLDIERS_PER_LEGACY_ARMY,
  describeMemberRules,
  legacyArmyCountToSoldiers,
  normalizeMemberRules,
  resolveArmyDenial,
  resolveUnDenial
};

export {
  DEFAULT_MEMBER_STANCE,
  INDEPENDENCE_DESIRE,
  INDEPENDENCE_STANCE,
  POWER_BIAS,
  POWER_FOCUS,
  describeMemberStance,
  normalizeMemberStance,
  prefersStrongConfederation,
  resolveLeaveRelationFloor
} from './memberStancePolicy.js';
