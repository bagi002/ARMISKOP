import { resolveWarChance } from '../warTensionPolicy.js';
import { VALUE_RATES } from './valueRates.js';

// Koliko je država ugrožena (REQ-SW-1522). Susjedova napetost dolazi iz istog pravila po kojem on odlučuje o ratu
// (computeWarTension), pa je opasnost koju ministar javlja ona koja u igri zaista postoji.
// Vojska se gradi godinama, a odnosi se kvare za nekoliko poteza: zato i miran susjed nosi mali rizik, veći što je jači.
const TENSION_UNCERTAINTY = 25;
const DEFENDER_EDGE = 1.3;
const BATTLE_SHARPNESS = 3;
const NODES = Array.from({ length: 21 }, (_, index) => (index - 10) / 2.5);
const WEIGHTS = NODES.map((z) => Math.exp((-z * z) / 2));
const WEIGHT_SUM = WEIGHTS.reduce((sum, value) => sum + value, 0);

// Vjerovatnoća napada u jednom potezu, uz neizvjesnost procjene; uncertainty raste što se dalje gleda unaprijed.
function attackChance(tension, warParams, uncertainty = TENSION_UNCERTAINTY) {
  return NODES.reduce((sum, z, index) => (
    sum + WEIGHTS[index] * resolveWarChance(tension + z * uncertainty, warParams)
  ), 0) / WEIGHT_SUM;
}

// Koliko je susjed spreman da se pridruži napadu na nas: glatko raste što je odnos gori; pakt ga zadržava.
function joinWillingness({ relation, pact }) {
  const will = 1 / (1 + Math.exp(((Number(relation) || 0) + 35) / 10));
  return pact ? will / 4 : will;
}

// Koliko nam je susjed suparnik (0..1).
function rivalryOf(relation) {
  return 1 / (1 + Math.exp(((Number(relation) || 0) + 15) / 12));
}

function superiorityPart(superiority) {
  return 20 * Math.min(1, Math.max(0, superiority - 1)) - 30 * Math.min(1, 2 * Math.max(0, 1 - superiority));
}

function defeatChance(own, against) {
  return against > 0 ? 1 / (1 + ((DEFENDER_EDGE * own) / against) ** BATTLE_SHARPNESS) : 0;
}

// neighbors: [{ id, name, relation, strength, baseTension, stake, pact, enemy, warParams }]; own: naša snaga sa saveznicima.
function assessThreats(neighbors, own, { uncertainty } = {}) {
  const rows = neighbors.map((entry) => {
    const superiority = own > 0 ? entry.strength / own : (entry.strength > 0 ? 2 : 1);
    const tension = entry.baseTension + superiorityPart(superiority);
    return { ...entry, tension, chance: entry.enemy ? 0.5 : attackChance(tension, entry.warParams, uncertainty) };
  });
  rows.forEach((row) => {
    const joined = rows.reduce((sum, other) => (other === row ? sum : sum + joinWillingness(other) * other.strength), 0);
    row.defeat = defeatChance(own, row.strength + joined);
    row.risk = row.chance * row.defeat * row.stake;
  });
  return { rows, risk: rows.reduce((sum, row) => sum + row.risk, 0) };
}

// Očekivani gubitak u EUR: vjerovatnoća da država ostane bez dijela prihoda puta vrijednost tog prihoda.
function expectedLoss(neighbors, own, income, options) {
  const { risk } = assessThreats(neighbors, own, options);
  return (risk / (risk + VALUE_RATES.patience)) * (Math.max(0, income) / VALUE_RATES.patience);
}

// Neizvjesnost odnosa za odluku koja važi toliko poteza: kao slučajan hod, raste sa korijenom vremena (REQ-SW-1532).
function uncertaintyOver(turns, cycleTurns) {
  return TENSION_UNCERTAINTY * Math.sqrt(1 + Math.max(0, turns) / Math.max(1, cycleTurns));
}

// Brz pokazatelj opasnosti za vanredni budžet: vjerovatnoća poraza protiv svih koji bi nam se vjerovatno pridružili protivniku.
function hostilePressure(neighbors, own) {
  const hostile = neighbors.reduce((sum, entry) => sum + (entry.enemy ? 1 : joinWillingness(entry)) * entry.strength, 0);
  return defeatChance(Math.max(0, own), hostile);
}

// Zajednička opasnost dvije države (0..1): koliko je sila koja im je obema neprijateljska jača od njih zajedno.
// powers: [{ strength, relationToUs, relationToThem, atWar }].
function resolveSharedThreat(powers, ownStrength, theirStrength) {
  const together = Math.max(1, ownStrength + theirStrength);
  return Math.max(0, ...powers.map((power) => {
    const hostility = Math.min(power.atWar ? 1 : rivalryOf(power.relationToUs), rivalryOf(power.relationToThem));
    return hostility * (power.strength / (power.strength + together));
  }));
}

export {
  assessThreats, attackChance, defeatChance, expectedLoss, hostilePressure, joinWillingness, resolveSharedThreat, rivalryOf, uncertaintyOver
};
