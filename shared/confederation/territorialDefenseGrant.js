// Pravo republike clanice KF na malu teritorijalnu odbranu (Issue #395, REQ-SW-915; Issue #663).
// AI KF sama dodjeljuje republici bez prava na vojsku najmanju TO tek kada prodje dovoljno godina
// (TERRITORIAL_DEFENSE_MIN_YEARS, npr. 1965. za start 1945) i kada joj KF vec ostavlja dio budzeta
// (contributionPercent < 100). Mali limit vojnika i lako naoruzanje cuvaju umjerenu trku u naoruzanju.
const TERRITORIAL_DEFENSE_MIN_YEARS = 20;

const TERRITORIAL_DEFENSE_RIGHT = Object.freeze({
  armyLimit: 800,
  weaponLimits: Object.freeze({
    armored_vehicles: 10, artillery: 4, pvo: 0, tanks: 0, helicopters: 0, aircraft: 0
  })
});

// Januar svake godine pocevsi od startYear + 20 (Issue #663).
function isTerritorialDefensePulse({ currentYear, currentMonth, startYear }) {
  const year = Number(currentYear);
  const start = Number(startYear);
  return Number(currentMonth) === 1
    && Number.isInteger(year)
    && Number.isInteger(start)
    && year >= start + TERRITORIAL_DEFENSE_MIN_YEARS;
}

// members: [{ memberId, armyAllowed, contributionPercent }]; vraca [{ memberId, armyAllowed, armyLimit, weaponLimits }].
function planTerritorialDefenseGrants(members = []) {
  return members
    .filter((member) => member.armyAllowed === false && Number(member.contributionPercent ?? 100) < 100)
    .map((member) => ({
      memberId: member.memberId,
      armyAllowed: true,
      armyLimit: TERRITORIAL_DEFENSE_RIGHT.armyLimit,
      weaponLimits: { ...TERRITORIAL_DEFENSE_RIGHT.weaponLimits }
    }));
}

export {
  TERRITORIAL_DEFENSE_MIN_YEARS,
  TERRITORIAL_DEFENSE_RIGHT,
  isTerritorialDefensePulse,
  planTerritorialDefenseGrants
};
