import { FORMATION_GROUP_IDS_SQL } from '../../../shared/weapons/armyZoneSql.js';

// Broj vojnika vojske (REQ-SW-345): vojnik je covjek sa puskom, pa jedinica daje min(ljudi, puske).
function soldiersSql(armyIdExpression, extraCondition = '') {
  return `COALESCE((
    SELECT SUM(MIN(g.personnel, COALESCE((
      SELECT SUM(s.quantity) FROM simulation_army_weapon_stacks s WHERE s.group_id = g.id AND s.category = 'small_arms'
    ), 0)))
    FROM simulation_army_groups g WHERE g.army_id = ${armyIdExpression} AND g.group_type = 'unit'${extraCondition}
  ), 0)`;
}

function armySoldiersSql(armyIdExpression) {
  return soldiersSql(armyIdExpression);
}

// Vojnici jedinica u rezervnom sastavu (REQ-SW-487); aktivni su ukupno minus ovi.
function armyFormationSoldiersSql(armyIdExpression) {
  return soldiersSql(armyIdExpression, ` AND g.id IN (${FORMATION_GROUP_IDS_SQL})`);
}

export { armyFormationSoldiersSql, armySoldiersSql };
