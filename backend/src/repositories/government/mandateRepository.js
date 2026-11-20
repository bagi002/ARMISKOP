import { all, run } from '../../config/database.js';
import {
  GOVERNMENT_POSTS,
  findMandateOption,
  isFullyAiGoverned,
  normalizeMandateParams,
  parseMandatePost
} from '../../../../shared/government/index.js';

// Opcije mandata i zastavica "Premijer smije mijenjati" (REQ-SW-374, REQ-SW-375).
function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function mapOptionRow(row) {
  return {
    simulationId: Number(row.simulation_id),
    stateId: Number(row.state_id),
    armyId: row.army_id === null || row.army_id === undefined ? null : Number(row.army_id),
    post: row.post,
    optionKey: row.option_key,
    enabled: Number(row.enabled) === 1,
    params: normalizeMandateParams(row.option_key, parseJson(row.params_json, {})),
    updatedTurn: Number(row.updated_turn)
  };
}

// Generali iste drzave dijele kljuc opcije, pa se trazi i po funkciji kada je zadata.
async function findMandateOptionRow(stateId, optionKey, post = null) {
  const [row] = post
    ? await all('SELECT * FROM simulation_mandates WHERE state_id = ? AND option_key = ? AND post = ?;', [stateId, optionKey, post])
    : await all('SELECT * FROM simulation_mandates WHERE state_id = ? AND option_key = ?;', [stateId, optionKey]);
  return row ? mapOptionRow(row) : null;
}

// Stanje opcije; bez reda vraca podrazumijevane parametre i iskljucen prekidac.
async function loadMandateOptionState(stateId, optionKey, post = null) {
  const stored = await findMandateOptionRow(stateId, optionKey, post);
  if (stored) return stored;
  const option = findMandateOption(optionKey);
  return { stateId, post: post ?? option?.post ?? null, optionKey, enabled: false, params: option ? option.defaultParams() : {}, updatedTurn: 0 };
}

async function listPostMandateRows(stateId, post) {
  const rows = await all('SELECT * FROM simulation_mandates WHERE state_id = ? AND post = ?;', [stateId, post]);
  return rows.map(mapOptionRow);
}

async function listStateMandateRows(stateId) {
  const rows = await all('SELECT * FROM simulation_mandates WHERE state_id = ?;', [stateId]);
  return rows.map(mapOptionRow);
}

async function listEnabledMandates(simulationId, optionKey) {
  const rows = await all(
    'SELECT * FROM simulation_mandates WHERE simulation_id = ? AND option_key = ? AND enabled = 1;',
    [simulationId, optionKey]
  );
  return rows.map(mapOptionRow);
}

async function saveMandateOptionRow({ simulationId, stateId, post, optionKey, enabled, params, turnNumber }) {
  await run(
    `INSERT INTO simulation_mandates (simulation_id, state_id, post, army_id, option_key, enabled, params_json, updated_turn)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(state_id, post, option_key) DO UPDATE SET
       enabled = excluded.enabled, params_json = excluded.params_json, updated_turn = excluded.updated_turn;`,
    [simulationId, stateId, post, parseMandatePost(post)?.armyId ?? null, optionKey, enabled ? 1 : 0, JSON.stringify(params), turnNumber]
  );
}

async function findPremierMayTune(stateId, post) {
  const [row] = await all('SELECT premier_may_tune FROM simulation_mandate_posts WHERE state_id = ? AND post = ?;', [stateId, post]);
  return Number(row?.premier_may_tune) === 1;
}

async function listPremierMayTune(stateId) {
  const rows = await all('SELECT post, premier_may_tune FROM simulation_mandate_posts WHERE state_id = ?;', [stateId]);
  return new Map(rows.map((row) => [row.post, Number(row.premier_may_tune) === 1]));
}

async function savePremierMayTune({ simulationId, stateId, post, premierMayTune }) {
  await run(
    `INSERT INTO simulation_mandate_posts (simulation_id, state_id, post, premier_may_tune) VALUES (?, ?, ?, ?)
     ON CONFLICT(state_id, post) DO UPDATE SET premier_may_tune = excluded.premier_may_tune;`,
    [simulationId, stateId, post, premierMayTune ? 1 : 0]
  );
}

// Map(stateId -> boolean): true ako premijer i svi ministri imaju sve opcije ukljucene (REQ-SW-543).
async function loadFullyAiGovernedByStateId(simulationId) {
  const placeholders = GOVERNMENT_POSTS.map(() => '?').join(',');
  const rows = await all(
    `SELECT state_id, post, SUM(CASE WHEN enabled = 1 THEN 1 ELSE 0 END) AS enabled
     FROM simulation_mandates
     WHERE simulation_id = ? AND post IN (${placeholders})
     GROUP BY state_id, post;`,
    [simulationId, ...GOVERNMENT_POSTS]
  );
  const countsByState = new Map();
  rows.forEach((row) => {
    const stateId = Number(row.state_id);
    const counts = countsByState.get(stateId) ?? {};
    counts[row.post] = Number(row.enabled) || 0;
    countsByState.set(stateId, counts);
  });
  const flags = new Map();
  for (const [stateId, counts] of countsByState) {
    flags.set(stateId, isFullyAiGoverned(counts));
  }
  return flags;
}

export {
  findPremierMayTune,
  listEnabledMandates,
  listPostMandateRows,
  listPremierMayTune,
  listStateMandateRows,
  loadFullyAiGovernedByStateId,
  loadMandateOptionState,
  saveMandateOptionRow,
  savePremierMayTune
};
