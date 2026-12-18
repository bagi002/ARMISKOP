// Pravo republike clanice KF na malu teritorijalnu odbranu (Issue #395, REQ-SW-915).
// AI KF sama dodjeljuje republici bez prava na vojsku najmanju TO: mali limit vojnika i lako naoruzanje
// (bez tenkova, helikoptera i avijacije), pa trka u naoruzanju ostaje umjerena.
const TERRITORIAL_DEFENSE_RIGHT = Object.freeze({
  armyLimit: 800,
  weaponLimits: Object.freeze({
    armored_vehicles: 10, artillery: 4, pvo: 0, tanks: 0, helicopters: 0, aircraft: 0
  })
});

// Januar svake godine poslije startne (isti puls kao zahtjevi republika, REQ-SW-614).
function isTerritorialDefensePulse({ currentYear, currentMonth, startYear }) {
  const year = Number(currentYear);
  const start = Number(startYear);
  return Number(currentMonth) === 1 && Number.isInteger(year) && Number.isInteger(start) && year > start;
}

// members: [{ memberId, armyAllowed }]; vraca [{ memberId, armyAllowed, armyLimit, weaponLimits }].
function planTerritorialDefenseGrants(members = []) {
  return members
    .filter((member) => member.armyAllowed === false)
    .map((member) => ({
      memberId: member.memberId,
      armyAllowed: true,
      armyLimit: TERRITORIAL_DEFENSE_RIGHT.armyLimit,
      weaponLimits: { ...TERRITORIAL_DEFENSE_RIGHT.weaponLimits }
    }));
}

export { TERRITORIAL_DEFENSE_RIGHT, isTerritorialDefensePulse, planTerritorialDefenseGrants };
