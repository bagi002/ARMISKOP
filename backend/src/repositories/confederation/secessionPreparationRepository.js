import { all } from '../../config/database.js';

// Zabiljezeni potezi pripreme republike za nezavisnost (Issue #378, REQ-SW-896): po jedan dogadjaj po potezu.
const PREPARATION_KIND = 'secession_preparation';

function preparationKey(confederationId, republicId, turnNumber) {
  return `${PREPARATION_KIND}:${Number(confederationId)}:${Number(republicId)}:${Number(turnNumber)}`;
}

// Broj poteza pripreme poslije posljednjeg prisilnog povratka (afterTurn) ili svih ako povratka nije bilo.
async function countPreparationTurns(simulationId, confederationId, republicId, afterTurn = null) {
  const [row] = await all(
    `SELECT COUNT(*) AS turns FROM simulation_relation_events
      WHERE simulation_id = ? AND kind = ? AND ref_key LIKE ? AND turn_number > ?;`,
    [simulationId, PREPARATION_KIND, `${PREPARATION_KIND}:${Number(confederationId)}:${Number(republicId)}:%`, afterTurn ?? -1]
  );
  return Number(row?.turns) || 0;
}

// Ostale clanice iste KF (za granicu i raspored snaga).
async function listOtherMemberIds(simulationId, confederationId, republicId) {
  const rows = await all(
    'SELECT member_state_id FROM simulation_confederation_members WHERE simulation_id = ? AND confederation_state_id = ? AND member_state_id <> ?;',
    [simulationId, Number(confederationId), Number(republicId)]
  );
  return rows.map((row) => Number(row.member_state_id));
}

export { PREPARATION_KIND, countPreparationTurns, listOtherMemberIds, preparationKey };
