// Vlada drzave (REQ-SW-308): premijer i sedam ministarstava; svaki inzenjer ima jedan perk vezan za ministarstvo.
const PREMIER_POST = 'premier';

const MINISTRIES = Object.freeze([
  { key: 'defense', label: 'Ministarstvo odbrane', short: 'Odbrana' },
  { key: 'education', label: 'Ministarstvo prosvjete', short: 'Prosvjeta' },
  { key: 'industry', label: 'Ministarstvo industrije', short: 'Industrija' },
  { key: 'infrastructure', label: 'Ministarstvo infrastrukture', short: 'Infrastruktura' },
  { key: 'foreign', label: 'Ministarstvo spoljnih poslova', short: 'Spoljni poslovi' },
  { key: 'finance', label: 'Ministarstvo finansija', short: 'Finansije' },
  { key: 'interior', label: 'Ministarstvo unutrašnjih poslova', short: 'Unutrašnji poslovi' }
]);

const MINISTRY_KEYS = Object.freeze(MINISTRIES.map((entry) => entry.key));
const GOVERNMENT_POSTS = Object.freeze([PREMIER_POST, ...MINISTRY_KEYS]);

// Efekti: max je vrednost na punoj snazi perka (snaga 0..1). Udeo -0.15 znaci 15% manje.
const PERKS = Object.freeze([
  { key: 'logistician', ministry: 'defense', label: 'Logističar', effects: [{ bonus: 'armyUpkeep', max: -0.15 }] },
  { key: 'procurement_negotiator', ministry: 'defense', label: 'Pregovarac nabavke', effects: [{ bonus: 'procurementPrice', max: -0.06 }] },
  { key: 'mobilizer', ministry: 'defense', label: 'Mobilizator', effects: [{ bonus: 'mobilizationTurns', max: -1 }] },
  { key: 'academic', ministry: 'education', label: 'Akademik', effects: [{ bonus: 'engineerStartLevel', max: 0.15 }] },
  { key: 'rector', ministry: 'education', label: 'Rektor', effects: [{ bonus: 'universityUpkeep', max: -0.2 }] },
  { key: 'talent_keeper', ministry: 'education', label: 'Čuvar kadrova', effects: [{ bonus: 'engineerEmigration', max: -0.3 }] },
  { key: 'industrialist', ministry: 'industry', label: 'Industrijalac', effects: [{ bonus: 'factoryProfit', max: 0.08 }] },
  { key: 'technologist', ministry: 'industry', label: 'Tehnolog', effects: [{ bonus: 'factoryXpCost', max: -0.1 }] },
  { key: 'plant_keeper', ministry: 'industry', label: 'Čuvar pogona', effects: [{ bonus: 'factoryXpDecay', max: -0.15 }] },
  { key: 'builder', ministry: 'infrastructure', label: 'Graditelj', effects: [{ bonus: 'infrastructureCost', max: -0.12 }] },
  { key: 'urbanist', ministry: 'infrastructure', label: 'Urbanista', effects: [{ bonus: 'cityAttraction', max: 0.1 }] },
  { key: 'diplomat', ministry: 'foreign', label: 'Diplomata', effects: [{ bonus: 'unTax', max: -0.1 }] },
  { key: 'trade_envoy', ministry: 'foreign', label: 'Trgovinski izaslanik', effects: [{ bonus: 'weaponSaleIncome', max: 0.08 }] },
  { key: 'peacemaker', ministry: 'foreign', label: 'Mirotvorac', effects: [{ bonus: 'peacePayments', max: -0.1 }] },
  { key: 'tax_collector', ministry: 'finance', label: 'Poreznik', effects: [{ bonus: 'cityTax', max: 0.05 }] },
  { key: 'credit_analyst', ministry: 'finance', label: 'Kreditni analiticar', effects: [{ bonus: 'creditInterest', max: -0.15 }] },
  { key: 'integrator', ministry: 'interior', label: 'Integrator', effects: [{ bonus: 'assimilation', max: 0.01 }] },
  {
    key: 'law_and_order',
    ministry: 'interior',
    label: 'Red i mir',
    effects: [{ bonus: 'uprisingThreshold', max: 0.12 }, { bonus: 'occupationExodus', max: -0.5 }]
  },
  { key: 'demographer', ministry: 'interior', label: 'Demograf', effects: [{ bonus: 'populationEmigration', max: -0.2 }] }
]);

const PERK_KEYS = Object.freeze(PERKS.map((perk) => perk.key));
const PERK_BY_KEY = new Map(PERKS.map((perk) => [perk.key, perk]));

function isGovernmentPost(post) {
  return GOVERNMENT_POSTS.includes(post);
}

function isPerkKey(key) {
  return PERK_BY_KEY.has(key);
}

function findPerk(key) {
  return PERK_BY_KEY.get(key) ?? null;
}

function listMinistryPerks(ministry) {
  return PERKS.filter((perk) => perk.ministry === ministry);
}

// Osnovni perk ministarstva: koristi se kada ministar nema perk tog ministarstva (deluje na 1/3).
function resolveBasePerk(ministry) {
  return listMinistryPerks(ministry)[0] ?? null;
}

function resolvePostLabel(post) {
  if (post === PREMIER_POST) return 'Premijer';
  return MINISTRIES.find((entry) => entry.key === post)?.label ?? post;
}

function resolveMinistryShort(ministry) {
  return MINISTRIES.find((entry) => entry.key === ministry)?.short ?? ministry;
}

export {
  GOVERNMENT_POSTS,
  MINISTRIES,
  MINISTRY_KEYS,
  PERKS,
  PERK_KEYS,
  PREMIER_POST,
  findPerk,
  isGovernmentPost,
  isPerkKey,
  listMinistryPerks,
  resolveBasePerk,
  resolveMinistryShort,
  resolvePostLabel
};
