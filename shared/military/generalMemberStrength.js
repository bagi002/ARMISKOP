// Vojna snaga republike u rasporedu vojske KF (Issue #375, REQ-SW-893).
// Vojno jaca republika koja tezi nezavisnosti je opasnija, pa KF u njoj drzi vise snaga. Snaga se mjeri
// poenima vojske republike u odnosu na poene vojske KF; republika sa pola snage KF je "puna" snaga (1).
// Dodatak napetosti = 0.4 x dio zelje x dio snage (najvise +0.4), pa republika bez zelje (dio zelje 0)
// ne postaje prijetnja samo zbog snage, a slaba republika ne gubi raniji faktor.
const FULL_STRENGTH_RATIO = 0.5;
const STRENGTH_TENSION_BOOST = 0.4;

const clamp01 = (value) => Math.max(0, Math.min(1, value));

// Dio snage republike (0..1): poeni republike / (0.5 x poeni KF). Bez podataka o poenima je 0;
// KF bez poena a republika sa poenima je 1.
function memberStrengthPart(member) {
  const own = Number(member.armyPoints) || 0;
  const federal = Number(member.federalPoints) || 0;
  if (!(own > 0)) return 0;
  if (!(federal > 0)) return 1;
  return clamp01(own / (federal * FULL_STRENGTH_RATIO));
}

function memberStrengthBoost(desirePart, member) {
  return STRENGTH_TENSION_BOOST * desirePart * memberStrengthPart(member);
}

// Odnos poena republike i KF u procentima za belesku generala; null bez podataka.
function strengthPercent(member) {
  const own = Number(member.armyPoints) || 0;
  const federal = Number(member.federalPoints) || 0;
  if (!(own > 0) || !(federal > 0)) return null;
  return Math.round((own / federal) * 100);
}

export { FULL_STRENGTH_RATIO, STRENGTH_TENSION_BOOST, memberStrengthBoost, memberStrengthPart, strengthPercent };
