import { resolveWeaponUnitPoints } from '../weapons/weaponPoints.js';

// Bitke susreta (REQ-SW-353, REQ-SW-354): snaga strane, kraj bitke po pragovima i automatsko ime.
// Snaga je zbir borbenih poena (ATK + 0.8 DEF + 0.3 HELTH) / 3 svih komada strane.
function resolveStacksStrength(stacks) {
  return stacks.reduce((sum, stack) => {
    const points = resolveWeaponUnitPoints(stack);
    return sum + (Number.isFinite(points) ? points * Math.max(0, Number(stack.quantity) || 0) : 0);
  }, 0);
}

function strengthRatio(strength, reference) {
  return reference > 0 ? strength / reference : 0;
}

// Napadac gubi na <= attackerBreakRatio referentne snage, branilac na <= defenderBreakRatio; ako
// padnu oba praga, gubi strana sa manjim odnosom. Vraca 'attacker' | 'defender' | null (porazena strana).
function resolveContactBattleLoser({ attacker, defender, rules }) {
  const attackerRatio = strengthRatio(attacker.strength, attacker.reference);
  const defenderRatio = strengthRatio(defender.strength, defender.reference);
  const attackerBroken = attacker.strength <= 0 || attackerRatio <= rules.attackerBreakRatio;
  const defenderBroken = defender.strength <= 0 || defenderRatio <= rules.defenderBreakRatio;
  if (attackerBroken && defenderBroken) return attackerRatio <= defenderRatio ? 'attacker' : 'defender';
  if (attackerBroken) return 'attacker';
  if (defenderBroken) return 'defender';
  return null;
}

const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

function toRoman(value) {
  let rest = Math.max(1, Math.floor(value));
  let result = '';
  for (const [amount, letters] of ROMAN) {
    while (rest >= amount) {
      result += letters;
      rest -= amount;
    }
  }
  return result;
}

// "Bitka kod <grad>", uz rimski broj kada se ime ponavlja ("Bitka kod Lipice II").
function buildContactBattleName(cityName, existingNames) {
  const base = cityName ? `Bitka kod ${cityName}` : 'Bitka';
  const taken = new Set(existingNames);
  if (!taken.has(base)) return base;
  for (let index = 2; index < 1000; index += 1) {
    const candidate = `${base} ${toRoman(index)}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base} ${taken.size + 1}`;
}

export { buildContactBattleName, resolveContactBattleLoser, resolveStacksStrength, strengthRatio, toRoman };
