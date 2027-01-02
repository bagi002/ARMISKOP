// Koliko vojske limit konfederacije dozvoljava članici koja se priprema za izlazak (REQ-SW-1807, REQ-SW-1808).

// Vojni poeni po vojniku dok članica nema sopstvenu mjeru (izmjereno u partijama Balkana).
const POINTS_PER_SOLDIER = 2;
const MEASURED_SOLDIERS_MIN = 100;

// Najveća snaga u vojnim poenima pod limitom ljudstva; null = limit ljudstva ne postoji.
function resolveLimitStrength(rules, { points = 0, soldiers = 0 } = {}) {
  if (!rules || rules.armyLimit === null || rules.armyLimit === undefined) return null;
  const limit = Number(rules.armyLimit);
  const own = Math.max(0, Number(points) || 0);
  const count = Math.max(0, Number(soldiers) || 0);
  if (count >= limit) return own;
  const perSoldier = count >= MEASURED_SOLDIERS_MIN && own > 0 ? own / count : POINTS_PER_SOLDIER;
  return Math.max(own, limit * perSoldier);
}

// Limit sprečava ulaganje kad ispod njega ne stane snaga potrebna za izlazak, ili je neki tip naoružanja popunjen.
function isArmyLimitBlocking({ limitStrength, weaponRoom = null, neededStrength = 0 }) {
  if (limitStrength !== null && limitStrength < neededStrength) return true;
  return Object.values(weaponRoom ?? {}).some((room) => room <= 0);
}

// Novac koji pripremi za izlazak ide prvi: dio prihoda ciklusa srazmjeran jačini pripreme, najviše do limita,
// umanjen za ono što je vojska već dobila a nije potrošila.
function resolvePreparationArmyNeed({ level, share, incomeCycle, unspent = 0, room = Infinity }) {
  const wanted = Math.max(0, Number(level) || 0) * share * Math.max(0, incomeCycle);
  return Math.max(0, Math.min(wanted, room) - Math.max(0, unspent));
}

export { POINTS_PER_SOLDIER, isArmyLimitBlocking, resolveLimitStrength, resolvePreparationArmyNeed };
