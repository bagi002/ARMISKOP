import { createHash } from 'node:crypto';
import { canGrantOffensiveMandate, listOpposingViolations } from '../../../../shared/un/warMandateRules.js';
import { all, runTrial } from '../../config/database.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { listCasusBelli } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { ensureDiplomacySeeded } from '../../repositories/diplomacy/diplomacySeedRepository.js';
import { findTurnNumber } from '../../repositories/diplomacy/relationRepository.js';
import { loadUnWarContexts } from '../../repositories/un/unWarContextRepository.js';
import { insertSimulationWar } from '../../repositories/simulationWarRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { loadStateProfiles } from '../diplomacy/stateProfileService.js';
import { WarError, conflictError, validationError } from '../warErrors.js';
import { captureDiplomacy, collectConsequences } from './warConsequences.js';

// Objava rata igraca (REQ-SW-1392): pregled i potvrda rade istu objavu. Pregled je izvrsi pa odbaci, a potvrda je
// zadrzi samo ako su posljedice iste kao u pregledu koji je igrac potvrdio.
const joinNames = (profiles) => profiles.map((profile) => profile.name).join(', ').replace(/, ([^,]*)$/, ' i $1');

function suggestNames(own, opponents) {
  const sideAName = joinNames(own).slice(0, 80);
  const sideBName = joinNames(opponents).slice(0, 80);
  return { name: `Rat ${sideAName} – ${sideBName}`.slice(0, 120), sideAName, sideBName };
}

// Otvorena glasanja UN-a o nekoj od strana rata.
async function listOpenResolutions(simulationId, stateIds) {
  const rows = await all(
    `SELECT r.resolution_number, r.title, r.target_state_id, m.state_ids
     FROM simulation_un_resolutions r LEFT JOIN simulation_un_resolution_measures m ON m.resolution_id = r.id
     WHERE r.simulation_id = ? AND r.status = 'pending' ORDER BY r.resolution_number;`,
    [simulationId]
  );
  const wanted = new Set(stateIds);
  const open = new Map(rows
    .filter((row) => wanted.has(Number(row.target_state_id)) || JSON.parse(row.state_ids ?? '[]').some((id) => wanted.has(Number(id))))
    .map((row) => [Number(row.resolution_number), row.title]));
  return [...open].map(([number, title]) => ({ number, title }));
}

async function loadContext(simulationId, payload) {
  const { sideAParticipantIds: ownIds, sideBParticipantIds: opponentIds } = payload;
  const ids = [...ownIds, ...opponentIds];
  const [turnNumber, profiles] = await Promise.all([findTurnNumber(simulationId), loadStateProfiles(simulationId, ids)]);
  if (ids.some((stateId) => !profiles.has(stateId))) {
    throw validationError('Jedan ili više izabranih učesnika ne pripadaju ovoj simulaciji.', 'participant_not_in_simulation');
  }
  const own = ownIds.map((stateId) => profiles.get(stateId));
  const opponents = opponentIds.map((stateId) => profiles.get(stateId));
  const casusBelli = (await listCasusBelli(simulationId, turnNumber))
    .filter((entry) => ownIds.includes(entry.holderStateId) && opponentIds.includes(entry.againstStateId));
  return {
    turnNumber, own, opponents, casusBelli,
    currentWars: own.flatMap((profile) => profile.wars).filter((war, index, wars) => wars.findIndex((entry) => entry.warId === war.warId) === index
      && opponents.some((profile) => profile.wars.some((entry) => entry.warId === war.warId))),
    suggested: suggestNames(own, opponents)
  };
}

// Mandat UN-a protiv napadaca po istom pravilu koje vazi i poslije objave (REQ-SW-782).
async function resolveUnReaction(simulationId, warId, stateIds) {
  const context = (await loadUnWarContexts(simulationId)).get(warId);
  return {
    violations: canGrantOffensiveMandate(context, 'B') ? listOpposingViolations(context, 'B').map((entry) => entry.text) : [],
    resolutions: await listOpenResolutions(simulationId, stateIds)
  };
}

// Otisak onoga sto je igrac vidio: snage, povodi, sporazumi i posljedice u tom potezu.
function previewKey({ turnNumber, own, opponents, casusBelli, consequences, un }) {
  const seen = [turnNumber, [...own, ...opponents].map((profile) => [profile.stateId, profile.points, profile.soldiers, profile.agreements]), casusBelli, consequences, un];
  return createHash('sha256').update(JSON.stringify(seen)).digest('hex').slice(0, 24);
}

// Snaga onih koji ulaze ili mogu uci, iz istog javnog profila kao i protivnikova.
async function withStrength(simulationId, consequences) {
  const groups = ['joined', 'calls', 'undecidedMembers'];
  const ids = [...new Set(groups.flatMap((key) => consequences[key].map((entry) => entry.stateId)))];
  if (!ids.length) return consequences;
  const profiles = await loadStateProfiles(simulationId, ids);
  return { ...consequences, ...Object.fromEntries(groups.map((key) => [
    key, consequences[key].map((entry) => ({ ...entry, points: profiles.get(entry.stateId)?.points ?? null }))
  ])) };
}

async function declareAndDescribe(simulationId, payload, context) {
  const before = await captureDiplomacy(simulationId);
  const warId = await insertSimulationWar(simulationId, payload);
  const consequences = await withStrength(simulationId, await collectConsequences(simulationId, warId, before, payload));
  const un = await resolveUnReaction(simulationId, warId, [...payload.sideAParticipantIds, ...payload.sideBParticipantIds]);
  const preview = { ...context, blocker: null, consequences, un };
  return { warId, preview: { ...preview, key: previewKey(preview) } };
}

// Bez izvrsenja: vraca posljedice, ili razlog zbog kog bi server odbio objavu.
async function previewWarDeclaration(simulationId, payload) {
  await ensureDiplomacySeeded(simulationId);
  return runExclusive(async () => {
    const context = await loadContext(simulationId, payload);
    try {
      return (await runTrial(() => declareAndDescribe(simulationId, payload, context))).preview;
    } catch (error) {
      if (!(error instanceof WarError) || error.kind !== 'conflict') throw error;
      return { ...context, blocker: { code: error.code, message: error.message }, consequences: null, un: null, key: null };
    }
  });
}

async function declareConfirmedWar(simulationId, payload, expectedKey) {
  await ensureDiplomacySeeded(simulationId);
  return runExclusive(async () => {
    const context = await loadContext(simulationId, payload);
    return withTransaction(async () => {
      const { warId, preview } = await declareAndDescribe(simulationId, payload, context);
      if (preview.key === expectedKey) return warId;
      const changed = conflictError('Stanje se promijenilo poslije pregleda. Pogledaj nove posljedice pa potvrdi ponovo.', 'war_preview_changed');
      changed.preview = preview;
      throw changed;
    });
  });
}

export { declareConfirmedWar, previewWarDeclaration };
