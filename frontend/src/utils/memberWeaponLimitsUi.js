import { WEAPON_LIMIT_CATEGORIES, effectiveWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';

// Pregled limita po tipu naoruzanja za clanice kojima KF dozvoljava vojsku (REQ-SW-757).
function weaponCell(limit, held) {
  if (limit === null || limit === undefined) return { text: 'Bez limita', tone: 'green', hint: 'KF nije zadala limit' };
  if (held > limit) {
    return { text: limit === 0 ? 'Zabranjeno' : `Do ${limit}`, tone: 'red', hint: 'Iznad limita: zateceno ostaje, novo se ne moze nabaviti' };
  }
  if (limit === 0) return { text: 'Zabranjeno', tone: 'neutral', hint: 'KF ne dozvoljava ovaj tip' };
  return {
    text: `Do ${limit.toLocaleString('sr-RS')}`,
    tone: 'gold',
    hint: held === limit ? 'Limit je popunjen' : `Moze jos ${(limit - held).toLocaleString('sr-RS')}`
  };
}

// members: clanice iz loadConfederationMembersStance. Vraca { columns, rows, withoutArmy }; trenutna drzava je prva.
function buildWeaponLimitOverview(members, currentStateId) {
  const all = members ?? [];
  const isCurrent = (member) => Number(member.stateId) === Number(currentStateId);
  const rows = all.filter((member) => member.rights?.armyAllowed)
    .sort((left, right) => Number(isCurrent(right)) - Number(isCurrent(left)) || left.name.localeCompare(right.name, 'sr'))
    .map((member) => {
      const limits = effectiveWeaponLimits(member.rights);
      return {
        stateId: member.stateId,
        name: member.name,
        isCurrent: isCurrent(member),
        cells: WEAPON_LIMIT_CATEGORIES.map(({ category, label }) => {
          const held = Number(member.weaponCounts?.[category]) || 0;
          return { category, label, held, ...weaponCell(limits?.[category], held) };
        })
      };
    });
  return {
    columns: WEAPON_LIMIT_CATEGORIES.map(({ category, label }) => ({ category, label })),
    rows,
    withoutArmy: all.filter((member) => member.rights && !member.rights.armyAllowed).map((member) => member.name)
  };
}

export { buildWeaponLimitOverview };
