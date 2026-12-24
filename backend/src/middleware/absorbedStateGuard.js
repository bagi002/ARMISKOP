import { all } from '../config/database.js';

// Pripojena drzava nije igriva (REQ-SW-643): izmjene i stranica te drzave vracaju razlog umjesto da rade sa duhom.
const STATE_KEY = /state_?ids?$|participant_?state_?ids$|side[AB]ParticipantIds$/i;

function collectStateIds(value, ids, key = '') {
  if (Array.isArray(value)) value.forEach((item) => collectStateIds(item, ids, key));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([field, item]) => collectStateIds(item, ids, field));
  else if (STATE_KEY.test(key) && Number.isInteger(Number(value)) && Number(value) > 0) ids.add(Number(value));
}

async function absorbedStateGuard(request, response, next) {
  try {
    const simulationId = Number(request.params.simulationId);
    const ids = new Set();
    const inPath = /\/states\/(\d+)(?:\/|$)/.exec(request.path);
    if (inPath) ids.add(Number(inPath[1]));
    if (request.method !== 'GET' && request.method !== 'HEAD') collectStateIds(request.body, ids);
    if (!ids.size || !Number.isInteger(simulationId)) return next();
    const [row] = await all(
      `SELECT s.name, h.name AS host_name FROM simulation_states s
       LEFT JOIN simulation_states h ON h.id = s.absorbed_into_state_id
       WHERE s.simulation_id = ? AND s.absorbed_into_state_id IS NOT NULL AND s.id IN (${[...ids].map(() => '?').join(', ')})
       LIMIT 1;`,
      [simulationId, ...ids]
    );
    if (!row) return next();
    return response.status(409).json({
      message: `Država ${row.name} više ne postoji: ujedinila se sa državom ${row.host_name ?? 'domacinom'}.`,
      code: 'state_unified'
    });
  } catch (error) {
    return next(error);
  }
}

export { absorbedStateGuard };
