import { all } from '../../config/database.js';
import { GENERAL_RUN_ORDER, defaultGeneralParams } from '../../../../shared/military/index.js';
import {
  MINISTRY_KEYS,
  PREMIER_POST,
  findMandateOption,
  generalPost,
  listMandateOptions
} from '../../../../shared/government/index.js';
import { saveMandateOptionRow, savePremierMayTune } from '../../repositories/government/mandateRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';

// Sirocad: vec ima neki AI mandat, vojsku, a nema defense.generals (REQ-SW-559).
// Drzava bez ikakvih mandata (igrac) se ne dira — inace seed "Balkan 1950" / rucna igra
// dobije Full AI cim se kreira vojska i prodje potez.

async function listOrphanMilitaryStates(simulationId) {
  return all(
    `
      SELECT DISTINCT a.state_id AS state_id, s.name
      FROM simulation_armies a
      INNER JOIN simulation_states s ON s.id = a.state_id
      WHERE a.simulation_id = ?
        AND COALESCE(s.is_un_entity, 0) = 0
        AND EXISTS (
          SELECT 1 FROM simulation_mandates any_ai
          WHERE any_ai.state_id = a.state_id AND any_ai.enabled = 1
        )
        AND NOT EXISTS (
          SELECT 1 FROM simulation_mandates m
          WHERE m.state_id = a.state_id AND m.option_key = 'defense.generals' AND m.enabled = 1
        )
      ORDER BY a.state_id ASC;
    `,
    [simulationId]
  );
}

async function enableOption(simulationId, stateId, post, optionKey, turnNumber) {
  const option = findMandateOption(optionKey);
  const params = option ? option.defaultParams() : {};
  await saveMandateOptionRow({
    simulationId,
    stateId,
    post,
    optionKey,
    enabled: true,
    params,
    turnNumber
  });
}

// Full AI bez sopstvene transakcije: za pozivaoce koji su vec u transakciji (osnivanje vlade u egzilu, REQ-SW-706).
async function enableStateFullAi(simulationId, stateId, turnNumber) {
  for (const option of listMandateOptions(PREMIER_POST)) {
    await enableOption(simulationId, stateId, PREMIER_POST, option.key, turnNumber);
  }
  for (const post of MINISTRY_KEYS) {
    await savePremierMayTune({ simulationId, stateId, post, premierMayTune: true });
    for (const option of listMandateOptions(post)) {
      await enableOption(simulationId, stateId, post, option.key, turnNumber);
    }
  }
  const armies = await all(
    'SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;',
    [simulationId, stateId]
  );
  for (const army of armies) {
    const post = generalPost(army.id);
    for (const optionKey of GENERAL_RUN_ORDER) {
      await saveMandateOptionRow({
        simulationId,
        stateId,
        post,
        optionKey,
        enabled: true,
        params: defaultGeneralParams(optionKey),
        turnNumber
      });
    }
  }
}

// Smjernice dodate poslije početka partije (REQ-SW-1532): AI država koja već ima ministra odbrane dobija ih jednom.
// Kad red postoji, njegovo stanje se ne dira; država igrača uključuje ih sama.
const LATER_DEFENSE_OPTIONS = Object.freeze(['defense.reform']);

async function enableLaterDefenseOptions(simulationId, stateIds, turnNumber) {
  for (const optionKey of LATER_DEFENSE_OPTIONS) {
    const rows = await all(
      `SELECT DISTINCT m.state_id FROM simulation_mandates m
       WHERE m.simulation_id = ? AND m.option_key = 'defense.armyBudgets' AND m.enabled = 1
         AND NOT EXISTS (SELECT 1 FROM simulation_mandates own WHERE own.state_id = m.state_id AND own.option_key = ?);`,
      [simulationId, optionKey]
    );
    for (const row of rows.filter((entry) => stateIds.has(Number(entry.state_id)))) {
      await enableOption(simulationId, Number(row.state_id), 'defense', optionKey, turnNumber);
    }
  }
}

async function bootstrapStateMilitaryAi(simulationId, stateId, turnNumber) {
  await withTransaction(() => enableStateFullAi(simulationId, stateId, turnNumber));
}

// Ranije je pri potezu palio Full AI na "sirocad"; ukinuto (REQ-SW-559/566).
// Ostaje no-op radi starog importa; bootstrap ide samo eksplicitno (seed Full AI).
async function ensureDefenseAiBootstrap(_simulationId) {
  return { bootstrapped: [] };
}

export { bootstrapStateMilitaryAi, enableLaterDefenseOptions, enableStateFullAi, ensureDefenseAiBootstrap, listOrphanMilitaryStates };
