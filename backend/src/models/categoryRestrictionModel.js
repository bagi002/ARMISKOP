import { WEAPON_LIMIT_CATEGORIES, effectiveWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';

// Sva ogranicenja drzave po kategoriji naoruzanja, iz svih izvora (REQ-SW-919).
// Red: { source, sourceLabel, category, kind: 'limit' | 'ban', limit, current, detail }.
function categoryLabelOf(category) {
  return WEAPON_LIMIT_CATEGORIES.find((entry) => entry.category === category)?.label ?? null;
}

function buildUnRestrictions(policy, held) {
  if (!policy?.isUnMember) return [];
  const rows = (policy.blockedCategories ?? []).map((category) => ({
    source: 'un', sourceLabel: 'UN embargo', category, kind: 'ban', limit: 0,
    current: held[category] ?? 0, detail: 'Zabranjena kupovina kategorije'
  }));
  if (policy.marketPurchaseBan) {
    rows.push({ source: 'un', sourceLabel: 'UN embargo', category: null, kind: 'ban', limit: 0, current: null, detail: 'Zabranjena svaka kupovina sa marketa' });
  }
  for (const limit of policy.categoryLimits ?? []) {
    rows.push({
      source: 'un', sourceLabel: 'UN rezolucija', category: limit.category, kind: 'limit',
      limit: limit.threshold, current: limit.currentValue,
      detail: limit.resolutions.map((r) => `#${r.resolutionNumber} ${r.resolutionTitle}`).join('; ')
    });
  }
  return rows;
}

function buildConfederationRestrictions(rules, held) {
  const limits = effectiveWeaponLimits(rules);
  if (!limits) return [];
  return WEAPON_LIMIT_CATEGORIES
    .filter(({ category }) => limits[category] !== null && limits[category] !== undefined)
    .map(({ category }) => ({
      source: 'confederation', sourceLabel: rules.confederationName ?? 'Konfederacija', category,
      kind: limits[category] === 0 ? 'ban' : 'limit', limit: limits[category],
      current: held[category] ?? 0, detail: 'Limit konfederacije; zatecena vojska iznad limita ostaje, zabranjen je novi priliv'
    }));
}

function buildPeaceRestrictions(obligations, held) {
  return obligations.map((row) => ({
    source: 'peace', sourceLabel: 'Mirovni sporazum', category: row.weapon_category, kind: 'limit',
    limit: Number(row.max_quantity), current: held[row.weapon_category] ?? 0,
    detail: `${row.agreement_name} (do ${String(row.until_month).padStart(2, '0')}/${row.until_year})`
  }));
}

function buildCategoryRestrictions({ unPolicy, rules, peaceObligations, held }) {
  return [
    ...buildConfederationRestrictions(rules, held),
    ...buildPeaceRestrictions(peaceObligations, held),
    ...buildUnRestrictions(unPolicy, held)
  ].map((row) => ({ ...row, categoryLabel: row.category ? categoryLabelOf(row.category) ?? row.category : 'Sve kategorije' }));
}

export { buildCategoryRestrictions };
