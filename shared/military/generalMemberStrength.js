// Vojna snaga republike u rasporedu vojske KF (Issue #375, REQ-SW-893).
// Vojno jaca republika koja tezi nezavisnosti je opasnija, pa KF u njoj drzi vise snaga. Snaga mnozi
// dio napetosti koji dolazi od zelje za nezavisnoscu (ne odnos): republika bez ikakve vojske ima mnozilac
// 0.4, a vec mala vojska ga naglo dize (logaritamski): 3% snage KF ~0.82 (vise nego duplo), 10% ~1.13,
// pola snage KF i vise 1.6. Republika bez zelje ne postaje prijetnja samo zbog snage (dio zelje je 0).
// Bez podataka o poenima (stari svijet, test) mnozilac je 1 (raniji raspored).
const STRENGTH_MULTIPLIER = Object.freeze({ none: 0.4, full: 1.6, fullRatio: 0.5, scale: 0.01 });

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const hasPoints = (member) => member.armyPoints !== undefined && member.armyPoints !== null;

// Odnos poena republike i poena KF (0 bez vojske); KF bez poena a republika sa poenima racuna se kao puna snaga.
function memberStrengthRatio(member) {
  const own = Number(member.armyPoints) || 0;
  const federal = Number(member.federalPoints) || 0;
  if (!(own > 0)) return 0;
  if (!(federal > 0)) return STRENGTH_MULTIPLIER.fullRatio;
  return own / federal;
}

// Mnozilac dijela zelje: 0.4 bez vojske, logaritamski raste do 1.6 na pola snage KF.
function memberStrengthMultiplier(member) {
  if (!hasPoints(member)) return 1;
  const { none, full, fullRatio, scale } = STRENGTH_MULTIPLIER;
  const ratio = memberStrengthRatio(member);
  const part = clamp01(Math.log(1 + ratio / scale) / Math.log(1 + fullRatio / scale));
  return none + (full - none) * part;
}

// Odnos poena republike i KF u procentima za belesku generala; null bez podataka.
function strengthPercent(member) {
  const own = Number(member.armyPoints) || 0;
  const federal = Number(member.federalPoints) || 0;
  if (!hasPoints(member) || !(federal > 0)) return null;
  return Math.round((own / federal) * 100);
}

export { STRENGTH_MULTIPLIER, memberStrengthMultiplier, memberStrengthRatio, strengthPercent };
