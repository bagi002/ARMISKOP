import { all } from '../../config/database.js';
import { mapEventRow } from './relationRepository.js';

// Istorija po paru drzava: cest dogadjaj jednog para ne istiskuje istoriju ostalih (REQ-SW-680).
const EVENTS_PER_PAIR = 20;

async function listPairEvents(simulationId, stateId) {
  const rows = await all(
    `SELECT * FROM (
       SELECT e.*, ROW_NUMBER() OVER (
         PARTITION BY CASE WHEN e.state_a_id = ? THEN e.state_b_id ELSE e.state_a_id END
         ORDER BY e.id DESC
       ) AS position
       FROM simulation_relation_events e
       WHERE e.simulation_id = ? AND e.state_b_id IS NOT NULL AND (e.state_a_id = ? OR e.state_b_id = ?)
     ) WHERE position <= ? ORDER BY id DESC;`,
    [stateId, simulationId, stateId, stateId, EVENTS_PER_PAIR]
  );
  return rows.map(mapEventRow);
}

export { EVENTS_PER_PAIR, listPairEvents };
