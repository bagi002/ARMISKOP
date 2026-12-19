// Pravo republike clanice KF na malu teritorijalnu odbranu (Issue #395, REQ-SW-915).
// AI KF sama dodjeljuje republici bez prava na vojsku najmanju TO: mali limit vojnika i lako naoruzanje
// (bez tenkova, helikoptera i avijacije), pa trka u naoruzanju ostaje umjerena. Dodjela prati aktivnu
// politiku KF iz scenarija: pod Centralizmom savezni centar zadrzava vojsku (Issue #669).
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

// Politika bez podatka (stari pozivi) ne blokira dodjelu.
function policyAllowsTerritorialDefense(policy) {
  return policy?.territorialDefense !== false;
}

// members: [{ memberId, armyAllowed }]; policy: aktivna politika KF (resolveConfederationPolicy).
// Vraca [{ memberId, armyAllowed, armyLimit, weaponLimits }].
function planTerritorialDefenseGrants(members = [], policy = null) {
  if (!policyAllowsTerritorialDefense(policy)) return [];
  return members
    .filter((member) => member.armyAllowed === false)
    .map((member) => ({
      memberId: member.memberId,
      armyAllowed: true,
      armyLimit: TERRITORIAL_DEFENSE_RIGHT.armyLimit,
      weaponLimits: { ...TERRITORIAL_DEFENSE_RIGHT.weaponLimits }
    }));
}

export {
  TERRITORIAL_DEFENSE_RIGHT,
  isTerritorialDefensePulse,
  planTerritorialDefenseGrants,
  policyAllowsTerritorialDefense
};
