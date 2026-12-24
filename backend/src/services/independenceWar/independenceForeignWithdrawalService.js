import { FOREIGN_WITHDRAWAL_REASON } from '../../../../shared/diplomacy/independenceAidPolicy.js';
import { closeStaleAllianceCalls } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { applyDiplomacyEvent } from '../../repositories/diplomacy/relationRepository.js';
import { loadIndependenceWarRules } from '../../repositories/independenceWar/independenceWarRulesRepository.js';
import { returnWithdrawnTerritory } from '../../repositories/independenceWar/independenceTerritoryReturnRepository.js';
import { listWarParticipantRows } from '../../repositories/simulationWarSharedRepository.js';
import {
  markParticipantsExited,
  releaseParticipantEngagements,
  settleBattlesAffectedByExits
} from '../../repositories/simulationWarPeaceWriteHelpers.js';
import { bumpWarVersion, loadActiveWarContext, withTransaction } from '../../repositories/simulationWarWriteHelpers.js';

const BATTLE_WITHDRAWAL_REASON = 'foreign_withdrawal';

// Bezbjedan prelaz za ratove u koje su trece drzave usle prije REQ-SW-905 (REQ-SW-906): treca drzava
// izlazi iz rata za nezavisnost / ustanka bez mirovnog sporazuma i bez ratnog plijena. Zauzete celije
// se vracaju zvanicnim vlasnicima (status quo ante), bitke sa njenim jedinicama se poravnavaju, a
// otvoreni pozivi u taj rat zastarijevaju. Idempotentno: drugi poziv nema sta da uradi.

async function listForeignParticipants(rule) {
  return (await listWarParticipantRows(rule.warId))
    .filter((row) => row.status === 'active' && row.state_id !== null && !rule.allowed.has(Number(row.state_id)));
}

function sumReturnedCells(returned, stateId) {
  return returned
    .filter((entry) => entry.holderStateId === stateId || entry.officialStateId === stateId)
    .reduce((sum, entry) => sum + entry.cells, 0);
}

async function withdrawFromWars(simulationId, plan) {
  const withdrawnStates = new Set();
  for (const { rule, rows, simulation } of plan) {
    await markParticipantsExited(rows.map((row) => Number(row.id)), null, simulation, FOREIGN_WITHDRAWAL_REASON);
    rows.forEach((row) => withdrawnStates.add(Number(row.state_id)));
  }
  // Teritorija tek kada su svi izlasci upisani: drzava iz vise ratova iste matice vise nije protivnik.
  const returned = await returnWithdrawnTerritory(simulationId, [...withdrawnStates]);
  const reported = new Set();
  for (const { rule, rows, simulation } of plan) {
    const participantIds = rows.map((row) => Number(row.id));
    // Poseban razlog: bitka nije zatvorena mirom nego povlacenjem trece drzave (Issue #409).
    await releaseParticipantEngagements(rule.warId, participantIds, simulation.turnNumber, BATTLE_WITHDRAWAL_REASON);
    await settleBattlesAffectedByExits(rule.warId, participantIds, simulation, BATTLE_WITHDRAWAL_REASON);
    await closeStaleAllianceCalls(rule.warId, simulation.turnNumber);
    await bumpWarVersion(rule.warId);
    for (const row of rows) {
      const stateId = Number(row.state_id);
      // Vracena polja se navode jednom po drzavi, i kada izlazi iz vise ratova iste matice.
      const cells = reported.has(stateId) ? 0 : sumReturnedCells(returned, stateId);
      reported.add(stateId);
      await applyDiplomacyEvent(simulationId, {
        turn: simulation.turnNumber, stateAId: stateId, stateBId: rule.rebelStateId, kind: 'independence_withdrawal',
        note: `Povlačenje iz rata "${rule.warName}"${cells ? `, vraćeno ${cells} zauzetih polja` : ''}; dalje samo pomoć`,
        refKey: `independence_withdrawal:${rule.warId}:${stateId}`
      });
    }
  }
  return returned;
}

async function withdrawForeignParticipants(simulationId) {
  const plan = [];
  for (const rule of (await loadIndependenceWarRules(simulationId)).values()) {
    const rows = await listForeignParticipants(rule);
    if (rows.length) plan.push({ rule, rows });
  }
  if (plan.length === 0) return { withdrawn: [], returned: [] };
  return withTransaction(async () => {
    for (const entry of plan) {
      entry.simulation = (await loadActiveWarContext(simulationId, entry.rule.warId)).simulation;
    }
    const returned = await withdrawFromWars(simulationId, plan);
    const withdrawn = plan.flatMap(({ rule, rows }) => rows.map((row) => ({ warId: rule.warId, stateId: Number(row.state_id) })));
    return { withdrawn, returned };
  });
}

// Prije pregleda i obracuna bitaka (Issue #409): treca drzava se povlaci na pocetku poteza, pa prvi potez
// vise ne obracunava njen rat. Idempotentno; greska ne obara pregled ni obracun poteza.
async function withdrawForeignParticipantsBeforeBattles(simulationId) {
  try {
    return await withdrawForeignParticipants(simulationId);
  } catch (error) {
    console.error('Treće države nisu povučene prije obračuna bitaka:', error);
    return { withdrawn: [], returned: [] };
  }
}

export { withdrawForeignParticipants, withdrawForeignParticipantsBeforeBattles };
