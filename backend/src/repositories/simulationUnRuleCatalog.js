import { MARKET_CATEGORY_VALUES } from './simulationUnRuleValues.js';

const UN_RULE_KINDS = ['restriction', 'limit', 'sanction'];

// Rezolucija se sastoji od pojedinacnih mera (pravila). Svaka mera ima vrstu
// (mera na snazi / obaveza clanice / sankcija) i tip, a tipovi vezani za
// kategoriju naoruzanja se unose zasebno po kategoriji.
const UN_RULE_DEFINITIONS = {
  market_embargo: {
    kinds: ['restriction', 'sanction'],
    requiresCategory: false,
    requiresAmount: false,
    isSingle: true
  },
  category_embargo: {
    kinds: ['restriction', 'sanction'],
    requiresCategory: true,
    requiresAmount: false,
    isSingle: false
  },
  un_tax: {
    kinds: ['restriction', 'sanction'],
    requiresCategory: false,
    requiresAmount: true,
    isSingle: true,
    minAmount: 0,
    maxAmount: 100
  },
  budget_fine: {
    kinds: ['sanction'],
    requiresCategory: false,
    requiresAmount: true,
    isSingle: true,
    minAmount: 1
  },
  army_points_limit: {
    kinds: ['limit'],
    requiresCategory: false,
    requiresAmount: true,
    isSingle: true,
    minAmount: 0
  },
  territory_limit: {
    kinds: ['limit'],
    requiresCategory: false,
    requiresAmount: true,
    isSingle: true,
    minAmount: 0
  },
  category_quantity_limit: {
    kinds: ['limit'],
    requiresCategory: true,
    requiresAmount: true,
    isSingle: false,
    minAmount: 0
  }
};

const UN_RULE_TYPES = Object.keys(UN_RULE_DEFINITIONS);

function resolveUnRuleKey(rule) {
  return `${rule.kind}:${rule.type}:${rule.category ?? ''}`;
}

function normalizeUnRule(rawRule) {
  const kind = String(rawRule?.kind ?? '').trim();
  const type = String(rawRule?.type ?? '').trim();
  const definition = UN_RULE_DEFINITIONS[type];

  if (!definition) {
    throw new Error(`Tip mere "${type}" nije podrzan u UN rezolucijama.`);
  }

  if (!definition.kinds.includes(kind)) {
    throw new Error(`Mera "${type}" ne moze biti vrste "${kind}".`);
  }

  let category = null;

  if (definition.requiresCategory) {
    category = String(rawRule?.category ?? '').trim();

    if (!MARKET_CATEGORY_VALUES.includes(category)) {
      throw new Error('Mera vezana za kategoriju naoruzanja mora imati validnu kategoriju.');
    }
  }

  let amount = null;

  if (definition.requiresAmount) {
    amount = Number(rawRule?.amount);

    if (!Number.isFinite(amount)) {
      throw new Error('Mera mora imati brojcanu vrednost.');
    }

    if (definition.minAmount !== undefined && amount < definition.minAmount) {
      throw new Error(`Vrednost mere ne sme biti manja od ${definition.minAmount}.`);
    }

    if (definition.maxAmount !== undefined && amount > definition.maxAmount) {
      throw new Error(`Vrednost mere ne sme biti veca od ${definition.maxAmount}.`);
    }
  }

  return { kind, type, category, amount };
}

function normalizeUnRules(rawRules) {
  if (!Array.isArray(rawRules) || rawRules.length === 0) {
    throw new Error('Rezolucija mora sadrzati bar jednu meru.');
  }

  const normalizedRules = [];
  const seenKeys = new Set();
  const singleKeys = new Set();

  for (const rawRule of rawRules) {
    const rule = normalizeUnRule(rawRule);
    const ruleKey = resolveUnRuleKey(rule);

    if (seenKeys.has(ruleKey)) {
      continue;
    }

    if (UN_RULE_DEFINITIONS[rule.type].isSingle) {
      const singleKey = `${rule.kind}:${rule.type}`;

      if (singleKeys.has(singleKey)) {
        throw new Error(`Mera "${rule.type}" moze biti navedena samo jednom po vrsti.`);
      }

      singleKeys.add(singleKey);
    }

    seenKeys.add(ruleKey);
    normalizedRules.push(rule);
  }

  if (normalizedRules.some((rule) => rule.kind === 'sanction') && !normalizedRules.some((rule) => rule.kind === 'limit')) {
    throw new Error('Sankcije se mogu definisati samo uz bar jednu obavezu (limit) clanice.');
  }

  return normalizedRules;
}

export { UN_RULE_DEFINITIONS, UN_RULE_KINDS, UN_RULE_TYPES, normalizeUnRules };
