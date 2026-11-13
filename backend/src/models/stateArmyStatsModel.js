// Zbir vojski po drzavi za tabelu drzava: poeni, vojnici (REQ-SW-317) i komadi po kategoriji.
const STATE_ARMY_STAT_KEYS = [
  'smallArmsCount',
  'armoredVehicleCount',
  'artilleryCount',
  'tankCount',
  'pvoCount',
  'helicopterCount',
  'airplaneCount'
];

function createEmptyStateArmyStats() {
  return Object.fromEntries([
    ['points', 0], ['soldierCount', 0], ['activeSoldierCount', 0], ['formationSoldierCount', 0],
    ...STATE_ARMY_STAT_KEYS.map((key) => [key, 0])
  ]);
}

function enrichStatesWithArmyStats(states, armies = []) {
  const armyStatsByStateId = new Map();

  for (const army of armies) {
    const stateId = Number(army.stateId);
    if (!armyStatsByStateId.has(stateId)) armyStatsByStateId.set(stateId, createEmptyStateArmyStats());

    const stateStats = armyStatsByStateId.get(stateId);
    stateStats.points += Number(army.points ?? 0);
    // Vojnik je covjek sa puskom (REQ-SW-345).
    stateStats.soldierCount += Number(army.soldiers ?? 0);
    stateStats.activeSoldierCount += Number(army.activeSoldiers ?? 0);
    stateStats.formationSoldierCount += Number(army.formationSoldiers ?? 0);
    for (const key of STATE_ARMY_STAT_KEYS) stateStats[key] += Number(army[key] ?? 0);
  }

  return states.map((state) => {
    const stateStats = armyStatsByStateId.get(state.id);
    return stateStats ? { ...state, ...stateStats } : state;
  });
}

export { enrichStatesWithArmyStats };
