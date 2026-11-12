// Broj vojnika vojske (REQ-SW-345): vojnik je covjek sa puskom, pa jedinica daje min(ljudi, puske).
function armySoldiersSql(armyIdExpression) {
  return `COALESCE((
    SELECT SUM(MIN(g.personnel, COALESCE((
      SELECT SUM(s.quantity) FROM simulation_army_weapon_stacks s WHERE s.group_id = g.id AND s.category = 'small_arms'
    ), 0)))
    FROM simulation_army_groups g WHERE g.army_id = ${armyIdExpression} AND g.group_type = 'unit'
  ), 0)`;
}

export { armySoldiersSql };
