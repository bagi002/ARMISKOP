// Formacije clanice konfederacije i njihovo gasenje poslije nezavisnosti (REQ-SW-751, REQ-SW-752).
// Cisti planeri: ulaz su vec ucitane vojske i pravila, izlaz su radnje ministra odbrane.
const MERGE_UNITS_PER_TURN = 2;

// Dodatne formacije koje KF dozvoljava sadasnjim limitom vojnika (prazan limit = sve).
function unlockedMemberFormations(formations, rules) {
  if (!rules || !rules.armyAllowed) return [];
  const limit = rules.armyLimit === null || rules.armyLimit === undefined ? null : Number(rules.armyLimit);
  return (formations ?? []).filter((formation) => limit === null || limit >= formation.minSoldierLimit);
}

// Najvise jedna nova formacija po potezu i samo kada clanica vec ima osnovnu formaciju (TO / milicija).
function planMemberFormations({ formations, rules, stateArmyNames, takenNames }) {
  if (!stateArmyNames.length) return [];
  const own = new Set(stateArmyNames.map((name) => name.toLowerCase()));
  const taken = new Set(takenNames.map((name) => String(name).toLowerCase()));
  const next = unlockedMemberFormations(formations, rules)
    .find((formation) => !own.has(formation.name.toLowerCase()) && !taken.has(formation.name.toLowerCase()));
  if (!next) return [];
  const limit = rules.armyLimit === null || rules.armyLimit === undefined
    ? 'bez ogranicenja vojnika'
    : `limit ${Number(rules.armyLimit).toLocaleString('sr-RS')} vojnika`;
  return [{ name: next.name, reason: `${next.name}: KF dozvoljava ${limit}, republika formira novu formaciju` }];
}

function unitIsMovable(unit) {
  return unit.zone === 'active' && !unit.phase && !unit.engagedBattleId;
}

// armies: [{ armyId, name, units: [{ id, name, parentName, zone, phase, engagedBattleId }], reserveStacks: [{ id, quantity }],
//   weaponCount, openProcurement, balance }]; main: { armyId, name, holdings: Map(ime -> groupId), reserveGroupId }.
// Po potezu prelazi najvise MERGE_UNITS_PER_TURN jedinica; formacija bez jedinica predaje rezervu, a prazna se gasi.
function planFormationConsolidation({ formations, main, unitsPerTurn = MERGE_UNITS_PER_TURN }) {
  const actions = [];
  let budget = unitsPerTurn;
  for (const army of formations) {
    const movable = army.units.filter(unitIsMovable);
    const moving = movable.slice(0, Math.max(0, budget));
    budget -= moving.length;
    moving.forEach((unit) => actions.push({
      kind: 'merge_unit', fromArmyId: army.armyId, toArmyId: main.armyId, groupId: unit.id,
      targetParentGroupId: main.holdings.get(unit.parentName) ?? null,
      reason: `${unit.name}: iz formacije ${army.name} prelazi u ${main.name}`
    }));
    const unitsLeft = army.units.length - moving.length;
    if (unitsLeft > 0) continue;
    const canMoveReserve = army.reserveStacks.length > 0 && main.reserveGroupId;
    if (canMoveReserve) {
      actions.push({
        kind: 'merge_reserve', fromArmyId: army.armyId, toArmyId: main.armyId, targetGroupId: main.reserveGroupId,
        transfers: army.reserveStacks.map((stack) => ({ stackId: stack.id, quantity: stack.quantity })),
        reason: `Rezerva formacije ${army.name} prelazi u ${main.name}`
      });
    }
    const transferred = canMoveReserve ? army.reserveStacks.reduce((total, stack) => total + stack.quantity, 0) : 0;
    if (army.units.length === 0 && army.weaponCount === transferred && army.openProcurement === 0) {
      actions.push({
        kind: 'delete', armyId: army.armyId, keeperArmyId: main.armyId, balance: army.balance,
        reason: `Formacija ${army.name} se gasi${army.balance > 0 ? ` (novac prelazi u ${main.name})` : ''}`
      });
    }
  }
  return actions;
}

export { MERGE_UNITS_PER_TURN, planFormationConsolidation, planMemberFormations, unlockedMemberFormations };
