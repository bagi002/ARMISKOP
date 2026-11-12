// Izvestaji sa bojista i pregled stanja u ratu iz krugova i gubitaka poteza (REQ-SW-243).
const TOP_WEAPONS = 3;

function emptyLosses() {
  return { units: 0, points: 0, weapons: new Map() };
}

function addLoss(target, row) {
  const units = Number(row.units ?? 0);
  target.units += units;
  target.points += Number(row.points ?? 0);
  target.weapons.set(row.weapon_name, (target.weapons.get(row.weapon_name) ?? 0) + units);
}

function presentLosses(losses) {
  return {
    units: losses.units,
    points: Math.round(losses.points),
    top: [...losses.weapons.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, TOP_WEAPONS)
      .map(([name, units]) => ({ name, units }))
  };
}

function lossesByBattle(casualties) {
  const byBattle = new Map();
  casualties.forEach((row) => {
    const key = Number(row.battle_id);
    if (!byBattle.has(key)) byBattle.set(key, { attacker: emptyLosses(), defender: emptyLosses() });
    addLoss(byBattle.get(key)[row.side], row);
  });
  return byBattle;
}

function percentOf(part, whole) {
  return whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;
}

function buildBattleReport(row, losses, turnNumber) {
  const before = Number(row.front_position_before);
  const after = Number(row.front_position_after);
  const shift = after - before;
  const target = Number(row.target_territory);
  const backline = Number(row.backline_territory);
  const attackerLosses = presentLosses(losses?.attacker ?? emptyLosses());
  const defenderLosses = presentLosses(losses?.defender ?? emptyLosses());
  const totalUnits = attackerLosses.units + defenderLosses.units;
  return {
    key: `battle_report:${row.battle_id}:${turnNumber}`,
    type: 'battle_report',
    category: 'war',
    importance: 30 + Math.min(15, percentOf(Math.abs(shift), target)) + Math.min(10, Math.floor(totalUnits / 20)),
    payload: {
      battleId: Number(row.battle_id),
      warId: Number(row.war_id),
      warName: row.war_name,
      battleName: row.battle_name,
      roundNumber: Number(row.round_number),
      attacker: { id: row.attacker_state_id, name: row.attacker_state_name },
      defender: { id: row.defender_state_id, name: row.defender_state_name },
      shift,
      position: after,
      target,
      backline,
      targetPercent: after > 0 ? percentOf(after, target) : 0,
      backlinePercent: after < 0 ? percentOf(-after, backline) : 0,
      air: { attacker: Math.round(Number(row.attacker_air_points)), defender: Math.round(Number(row.defender_air_points)) },
      ground: { attacker: Math.round(Number(row.attacker_ground_points)), defender: Math.round(Number(row.defender_ground_points)) },
      losses: { attacker: attackerLosses, defender: defenderLosses }
    }
  };
}

function sideTotals(rows, warId) {
  const totals = { A: { units: 0, points: 0 }, B: { units: 0, points: 0 } };
  rows.filter((row) => Number(row.war_id) === warId).forEach((row) => {
    totals[row.war_side].units += Number(row.units ?? 0);
    totals[row.war_side].points += Math.round(Number(row.points ?? 0));
  });
  return totals;
}

function territoryBalance(battles) {
  const balance = { A: 0, B: 0 };
  battles.forEach((battle) => {
    const attackerSide = battle.attacker_side;
    const defenderSide = attackerSide === 'A' ? 'B' : 'A';
    if (battle.status === 'active') {
      const position = Number(battle.front_position);
      if (position > 0) balance[attackerSide] += position;
      if (position < 0) balance[defenderSide] += -position;
    } else if (battle.outcome === 'attacker_gain') {
      balance[attackerSide] += Number(battle.territory_transfer);
    } else if (battle.outcome === 'defender_gain') {
      balance[defenderSide] += Number(battle.territory_transfer);
    }
  });
  return balance;
}

function resolveLeader(territory, lossesTotal) {
  if (territory.A !== territory.B) return territory.A > territory.B ? 'A' : 'B';
  if (lossesTotal.A.points !== lossesTotal.B.points) return lossesTotal.A.points < lossesTotal.B.points ? 'A' : 'B';
  return null;
}

function buildWarReport(war, data, turnNumber) {
  const warId = Number(war.id);
  const rounds = data.rounds.filter((row) => Number(row.war_id) === warId);
  const battles = data.battles.filter((row) => Number(row.war_id) === warId);
  const momentumA = rounds.reduce((sum, row) => {
    const shift = Number(row.front_position_after) - Number(row.front_position_before);
    return sum + (row.attacker_side === 'A' ? shift : -shift);
  }, 0);
  const territory = territoryBalance(battles);
  const lossesTotal = sideTotals(data.warCasualties, warId);
  return {
    key: `war_report:${warId}:${turnNumber}`,
    type: 'war_report',
    category: 'war',
    importance: 40 + Math.min(20, rounds.length * 5),
    payload: {
      warId,
      warName: war.name,
      sideA: war.side_a_name,
      sideB: war.side_b_name,
      duration: Math.max(1, turnNumber - Number(war.start_turn_number)),
      activeBattles: battles.filter((battle) => battle.status === 'active').length,
      completedBattles: battles.filter((battle) => battle.status !== 'active').length,
      battlesThisTurn: rounds.length,
      momentum: { side: momentumA === 0 ? null : momentumA > 0 ? 'A' : 'B', km2: Math.abs(momentumA) },
      territory,
      lossesTurn: sideTotals(data.turnWarCasualties, warId),
      lossesTotal,
      leader: resolveLeader(territory, lossesTotal)
    }
  };
}

// data: { rounds, casualties, wars, battles, warCasualties } iz simulationChronicleFrontRepository.
function buildFrontEvents(data, turnNumber) {
  const losses = lossesByBattle(data.casualties);
  const warByBattle = new Map(data.rounds.map((row) => [Number(row.battle_id), Number(row.war_id)]));
  const turnWarCasualties = data.casualties.map((row) => ({ ...row, war_id: warByBattle.get(Number(row.battle_id)) }));
  const battleReports = data.rounds.map((row) => buildBattleReport(row, losses.get(Number(row.battle_id)), turnNumber));
  const warReports = data.wars.map((war) => buildWarReport(war, { ...data, turnWarCasualties }, turnNumber));
  return [...battleReports, ...warReports, ...buildBloodiestBattle(battleReports, turnNumber)];
}

function totalLossPoints(report) {
  return report.payload.losses.attacker.points + report.payload.losses.defender.points;
}

// Najkrvavija bitka poteza ima smisla samo kada je bilo vise bitaka sa gubicima.
function buildBloodiestBattle(battleReports, turnNumber) {
  const bloody = battleReports.filter((report) => totalLossPoints(report) > 0);
  if (bloody.length < 2) return [];
  const top = [...bloody].sort((a, b) => totalLossPoints(b) - totalLossPoints(a) || a.payload.battleId - b.payload.battleId)[0];
  const { battleId, warId, warName, battleName, attacker, defender, losses } = top.payload;
  return [{
    key: `bloodiest_battle:${turnNumber}`,
    type: 'bloodiest_battle',
    category: 'war',
    importance: 45,
    payload: { battleId, warId, warName, battleName, attacker, defender, losses, totalPoints: totalLossPoints(top), battles: bloody.length }
  }];
}

export { buildFrontEvents };
