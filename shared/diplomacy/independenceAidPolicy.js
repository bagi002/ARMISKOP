// Ratovi za nezavisnost i ustanci (Issue #398, REQ-SW-905..907): trece drzave ne ulaze u rat niti uzimaju
// teritoriju, nego zaracenoj strani salju novac, naoruzanje i rijetko dobrovoljacki bataljon pod njenom komandom.
// Ciste funkcije: iste brojke koriste obracun poteza i testovi.
const INDEPENDENCE_AID = Object.freeze({
  minRelation: 40,
  minRelationLead: 20,
  moneyShareMin: 0.03,
  moneyShareMax: 0.1,
  keepForeignMandatoryTurns: 3,
  minMoney: 1000,
  weaponShareMin: 0.02,
  weaponShareMax: 0.05,
  weaponMaxStacks: 6,
  volunteerRelation: 80,
  volunteerMinUnits: 4,
  relationBonus: 2,
  opponentRelationPenalty: -2
});

const FOREIGN_WITHDRAWAL_REASON = 'independence_foreign_withdrawal';
const FOREIGN_ENTRY_ERROR_CODE = 'independence_war_foreign_entry';

function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

// 0 na pragu odnosa, 1 pri odnosu 100.
function resolveAidIntensity(relation) {
  const { minRelation } = INDEPENDENCE_AID;
  return clamp01((Number(relation) - minRelation) / (100 - minRelation));
}

// Pomaze samo prijatelj primaoca koji je primaocu bitno blizi nego njegovom protivniku.
function isAidEligible({ relationToRecipient, relationToOpponent }) {
  const toRecipient = Number(relationToRecipient) || 0;
  const toOpponent = Number(relationToOpponent) || 0;
  return toRecipient >= INDEPENDENCE_AID.minRelation && toRecipient - toOpponent >= INDEPENDENCE_AID.minRelationLead;
}

function lerp(min, max, intensity) {
  return min + (max - min) * clamp01(intensity);
}

// 3-10% slobodne kase Spoljne obaveze (iznad 3 poteza obaveznih spoljnih izdataka); ispod 1.000 EUR nista.
function resolveMoneyAid({ foreignBalance, foreignMandatory, intensity }) {
  const reserve = Math.max(0, Number(foreignMandatory) || 0) * INDEPENDENCE_AID.keepForeignMandatoryTurns;
  const free = Math.max(0, (Number(foreignBalance) || 0) - reserve);
  const amount = Math.floor(free * lerp(INDEPENDENCE_AID.moneyShareMin, INDEPENDENCE_AID.moneyShareMax, intensity));
  return amount >= INDEPENDENCE_AID.minMoney ? amount : 0;
}

// 2-5% komada iz Rezerve po stack-u (najvise 6 stack-ova po potezu); manje od 1 komada se ne salje.
function resolveWeaponAidQuantity(quantity, intensity) {
  const share = lerp(INDEPENDENCE_AID.weaponShareMin, INDEPENDENCE_AID.weaponShareMax, intensity);
  return Math.max(0, Math.floor((Number(quantity) || 0) * share));
}

// Dobrovoljci: jednom po ratu, samo veoma bliski prijatelj koji kod kuce ostaje sa bar 3 bataljona.
function shouldSendVolunteers({ relation, unitCount, alreadySent }) {
  return !alreadySent && Number(relation) >= INDEPENDENCE_AID.volunteerRelation
    && Number(unitCount) >= INDEPENDENCE_AID.volunteerMinUnits;
}

// Status quo ante za drzavu koja izlazi: celije koje drzi tudje (ili drugi drze njene) i vise nisu
// u aktivnom sukobu vracaju se zvanicnom vlasniku. isStillOpposed(holder, official) -> bool.
function selectReturnedLocals({ holders, officials, stateIds, isStillOpposed }) {
  const leaving = new Set([...stateIds].map(Number));
  const returned = [];
  holders.forEach((holder, local) => {
    const official = officials[local];
    if (holder === null || official === null || holder === official) return;
    if (!leaving.has(Number(holder)) && !leaving.has(Number(official))) return;
    if (isStillOpposed(Number(holder), Number(official))) return;
    returned.push({ local, holder: Number(holder), official: Number(official) });
  });
  return returned;
}

function describeAidPackage({ money = 0, weapons = 0, volunteers = null }) {
  const parts = [];
  if (money > 0) parts.push(`${Math.round(money).toLocaleString('sr-RS')} EUR`);
  if (weapons > 0) parts.push(`${weapons} kom. naoružanja`);
  if (volunteers) parts.push(`dobrovoljci (${volunteers})`);
  return parts.join(', ');
}

export {
  FOREIGN_ENTRY_ERROR_CODE,
  FOREIGN_WITHDRAWAL_REASON,
  INDEPENDENCE_AID,
  describeAidPackage,
  isAidEligible,
  resolveAidIntensity,
  resolveMoneyAid,
  resolveWeaponAidQuantity,
  selectReturnedLocals,
  shouldSendVolunteers
};
