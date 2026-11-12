import { BATTLE_RULE_LIMITS } from '../../../shared/movement/battleRules.js';

// Prikaz i izmjena pravila bitaka (REQ-SW-358): udjeli se prikazuju u procentima, rastojanja u km.
const RATIO_KEYS = new Set(['attackerBreakRatio', 'defenderBreakRatio', 'breakoutLossRatio', 'garrisonDefenseBonus']);

function formatRuleValue(key, value) {
  if (RATIO_KEYS.has(key)) return `${Math.round(Number(value) * 100)}%`;
  return `${Number(value).toLocaleString('sr-RS')} km`;
}

function toRuleDraft(rules) {
  return Object.fromEntries(Object.keys(BATTLE_RULE_LIMITS).map((key) => [key, String(rules[key])]));
}

// Prazna ili neispravna polja se ne salju (backend zadrzava trenutnu vrijednost).
function toRulePayload(draft) {
  return Object.fromEntries(Object.entries(draft)
    .filter(([, value]) => value !== '' && Number.isFinite(Number(value)))
    .map(([key, value]) => [key, Number(value)]));
}

export { formatRuleValue, toRuleDraft, toRulePayload };
