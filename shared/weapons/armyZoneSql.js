import { FORMATION_STATUS } from './armyReserveGroups.js';

// SQL podupiti sa id-jevima grupa po zoni spremnosti (isto pravilo kao resolveGroupZones):
// Rezerva je podrazumijevana grupa sa podstablom, rezervni sastav je oznacena grupa sa podstablom.
const FORMATION_STATUS_LIST = Object.values(FORMATION_STATUS).map((status) => `'${status}'`).join(', ');

function groupSubtreeSql(rootCondition) {
  return `WITH RECURSIVE zone_tree(id) AS (`
    + `SELECT id FROM simulation_army_groups WHERE ${rootCondition} `
    + `UNION SELECT child.id FROM simulation_army_groups child INNER JOIN zone_tree ON child.parent_group_id = zone_tree.id`
    + `) SELECT id FROM zone_tree`;
}

const RESERVE_GROUP_IDS_SQL = groupSubtreeSql('is_default = 1');
const FORMATION_GROUP_IDS_SQL = groupSubtreeSql(`formation_status IN (${FORMATION_STATUS_LIST})`);

export { FORMATION_GROUP_IDS_SQL, RESERVE_GROUP_IDS_SQL };
