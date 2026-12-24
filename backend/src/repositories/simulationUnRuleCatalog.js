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

function resolveUnRuleTargetKey(rule) {
  return rule.targetScope === 'state' ? String(rule.targetStateId) : 'all';
}

function resolveUnRuleKey(rule) {
  return `${rule.kind}:${rule.type}:${rule.category ?? ''}:${resolveUnRuleTargetKey(rule)}`;
}

// Cilj pravila (REQ-SW-204): sve clanice ili jedna clanica; sankcija uvek pogadja clanicu koja krsi obavezu.
function normalizeUnRuleTarget(rawRule, kind, defaultTarget) {
  if (kind === 'sanction') {
    return { targetScope: 'global', targetStateId: null };
  }

  const targetScope = rawRule?.targetScope ?? defaultTarget.targetScope;
  if (targetScope !== 'state') {
    return { targetScope: 'global', targetStateId: null };
  }

  const targetStateId = Number(rawRule?.targetScope ? rawRule.targetStateId : defaultTarget.targetStateId);
  if (!Number.isInteger(targetStateId) || targetStateId <= 0) {
    throw new Error('Pravilo ciljano na članicu mora imati izabranu članicu.');
  }

  return { targetScope: 'state', targetStateId };
}

function normalizeUnRule(rawRule, defaultTarget) {
  const kind = String(rawRule?.kind ?? '').trim();
  const type = String(rawRule?.type ?? '').trim();
  const definition = UN_RULE_DEFINITIONS[type];

  if (!definition) {
    throw new Error(`Tip mjere "${type}" nije podržan u UN rezolucijama.`);
  }

  if (!definition.kinds.includes(kind)) {
    throw new Error(`Mjera "${type}" ne može biti vrste "${kind}".`);
  }

  let category = null;

  if (definition.requiresCategory) {
    category = String(rawRule?.category ?? '').trim();

    if (!MARKET_CATEGORY_VALUES.includes(category)) {
      throw new Error('Mjera vezana za kategoriju naoružanja mora imati validnu kategoriju.');
    }
  }

  let amount = null;

  if (definition.requiresAmount) {
    amount = Number(rawRule?.amount);

    if (!Number.isFinite(amount)) {
      throw new Error('Mjera mora imati brojčanu vrijednost.');
    }

    if (definition.minAmount !== undefined && amount < definition.minAmount) {
      throw new Error(`Vrijednost mjere ne smije biti manja od ${definition.minAmount}.`);
    }

    if (definition.maxAmount !== undefined && amount > definition.maxAmount) {
      throw new Error(`Vrijednost mjere ne smije biti veća od ${definition.maxAmount}.`);
    }
  }

  return { kind, type, category, amount, ...normalizeUnRuleTarget(rawRule, kind, defaultTarget) };
}

// Trajna pravila su jedna od odredbi rezolucije; rezolucija moze biti i bez njih (REQ-SW-203).
// defaultTarget vazi za pravila bez sopstvenog cilja (raniji oblik zahteva sa jednim ciljem rezolucije).
function normalizeUnRules(rawRules, defaultTarget = { targetScope: 'global', targetStateId: null }) {
  if (!Array.isArray(rawRules)) {
    throw new Error('Trajna pravila rezolucije moraju biti lista.');
  }

  const normalizedRules = [];
  const seenKeys = new Set();
  const singleKeys = new Set();

  for (const rawRule of rawRules) {
    const rule = normalizeUnRule(rawRule, defaultTarget);
    const ruleKey = resolveUnRuleKey(rule);

    if (seenKeys.has(ruleKey)) {
      continue;
    }

    if (UN_RULE_DEFINITIONS[rule.type].isSingle) {
      const singleKey = `${rule.kind}:${rule.type}:${resolveUnRuleTargetKey(rule)}`;

      if (singleKeys.has(singleKey)) {
        throw new Error(`Mjera "${rule.type}" može biti navedena samo jednom po vrsti i cilju.`);
      }

      singleKeys.add(singleKey);
    }

    seenKeys.add(ruleKey);
    normalizedRules.push(rule);
  }

  if (normalizedRules.some((rule) => rule.kind === 'sanction') && !normalizedRules.some((rule) => rule.kind === 'limit')) {
    throw new Error('Sankcije se mogu definisati samo uz bar jednu obavezu (limit) članice.');
  }

  return normalizedRules;
}

function listUnRuleTargetStateIds(rules) {
  return [...new Set(rules.filter((rule) => rule.targetScope === 'state').map((rule) => rule.targetStateId))];
}

export { UN_RULE_DEFINITIONS, UN_RULE_KINDS, UN_RULE_TYPES, listUnRuleTargetStateIds, normalizeUnRules };
