import { listActiveWarSides, listRegularStateIds } from '../../repositories/premier/premierWarRepository.js';
import { insertSimulationWar } from '../../repositories/simulationWarRepository.js';
import { conflictError } from '../warErrors.js';
import { syncConfederationMemberWars } from '../confederation/confederationMemberWarSyncService.js';

// Objava rata jedne drzave drugoj (REQ-SW-419, REQ-SW-933): napadac je strana A, meta strana B; pozivi saveznicima
// idu postojecim tokom rata. Radi unutar transakcije pozivaoca i vraca ID rata.
async function declareStateWar(simulationId, { stateId, stateName, targetId, targetName }) {
  const target = Number(targetId);
  if (!(await listRegularStateIds(simulationId)).has(target)) throw conflictError('Meta rata vise ne postoji.', 'war_target_missing');
  const atWar = (await listActiveWarSides(simulationId)).some((war) => (war.sides.A.includes(stateId) && war.sides.B.includes(target))
    || (war.sides.B.includes(stateId) && war.sides.A.includes(target)));
  if (atWar) throw conflictError('Drzave su vec u ratu.', 'already_at_war');
  const warId = await insertSimulationWar(simulationId, {
    name: `Rat ${stateName} - ${targetName}`,
    sideAName: stateName,
    sideBName: targetName,
    sideAParticipantIds: [stateId],
    sideBParticipantIds: [target]
  });
  // REQ-SW-694: clanice KF ulaze (AI) / pending (igrac); declare tek u next-turn (nema nested tx).
  await syncConfederationMemberWars(simulationId, { warId, allowDeclare: false });
  return warId;
}

export { declareStateWar };
