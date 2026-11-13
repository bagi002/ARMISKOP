import { armyPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { all } from '../config/database.js';
import { buildArmySnapshots } from '../models/simulationStatisticsModel.js';
import { splitSoldiers } from '../models/armyModel.js';
import { armyFormationSoldiersSql, armySoldiersSql } from './simulationArmySoldiersSql.js';

// Vojske datih drzava sa poenima i brojem komada/poenima po kategoriji naoruzanja.
async function listStateArmies(simulationId, stateIds) {
  if (stateIds.length === 0) return [];
  const placeholders = stateIds.map(() => '?').join(', ');
  const armyRows = await all(
    `SELECT a.id, a.name, a.state_id, s.name AS state_name, s.color AS state_color, ${armySoldiersSql('a.id')} AS soldiers,
       ${armyFormationSoldiersSql('a.id')} AS formation_soldiers
     FROM simulation_armies a INNER JOIN simulation_states s ON s.id = a.state_id
     WHERE a.simulation_id = ? AND a.state_id IN (${placeholders}) ORDER BY a.name ASC;`,
    [simulationId, ...stateIds]
  );
  const weaponRows = await all(
    `SELECT aws.army_id, aws.category, SUM(aws.quantity) AS quantity, SUM(${armyPointsSql('aws.')} * aws.quantity) AS points
     FROM simulation_army_weapon_stacks aws INNER JOIN simulation_armies a ON a.id = aws.army_id
     WHERE aws.simulation_id = ? AND a.state_id IN (${placeholders}) GROUP BY aws.army_id, aws.category;`,
    [simulationId, ...stateIds]
  );
  const snapshots = new Map(buildArmySnapshots(armyRows, weaponRows).map((army) => [army.armyId, army]));
  return armyRows.map((row) => {
    const snapshot = snapshots.get(Number(row.id));
    return {
      id: Number(row.id),
      name: row.name,
      stateId: Number(row.state_id),
      stateName: row.state_name,
      stateColor: row.state_color,
      points: snapshot.points,
      soldiers: Number(row.soldiers ?? 0),
      ...splitSoldiers(row.soldiers, row.formation_soldiers),
      categories: snapshot.categories
    };
  });
}

export { listStateArmies };
