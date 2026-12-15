import { reconcileUnTerritorialStanding } from './simulationUnMembershipExitRepository.js';
import { all, run } from '../config/database.js';
import { findSimulationById } from './simulationRepository.js';
import { applyArmyReadinessTurnMutations } from './simulationArmyReadinessTurnRepository.js';
import { resolveSimulationBattleTurn } from './simulationBattleTurnRepository.js';
import { runProcurementTurn } from '../services/procurementTurn/procurementTurnService.js';
import { applyTurnEconomyMutations } from './simulationEconomyTurnRepository.js';
import { applyTurnEducationMutations } from '../services/educationTurn/educationTurnService.js';
import { applyMinisterTurns } from '../services/government/ministerTurnService.js';
import { insertRightsAnswers } from './confederation/rightsAnswerRepository.js';
import { applyFederalHandover } from './confederation/federalHandoverRepository.js';
import { expirePendingDecisions } from './government/pendingDecisionRepository.js';
import { correctSimulationBudgetShares } from '../services/stateFinance/stateBudgetPlanService.js';
import { syncSimulationPots } from './simulationStateBudgetPotRepository.js';
import { applyMovementTurn } from './movement/movementTurnRepository.js';
import { chargeAirBaseUpkeep } from './airBases/airBaseRepository.js';
import { resolveTerritorialDefeats } from './simulationWarTerritorialDefeatRepository.js';
import { applyDiplomacyTurn } from './diplomacy/diplomacyTurnRepository.js';
import { recordIndustryTurnSnapshot } from './simulationIndustryStatisticsRepository.js';
import { findSimulationTurn, recordTurnIncome, recordTurnSnapshot } from './simulationStatisticsRepository.js';
import {
  applyTurnDegradationMutations,
  applyTurnStateBudgetMutations,
  NEXT_TURN_MONTH_INCREMENT
} from './simulationTurnMutationsRepository.js';
import { conflictError } from '../services/warErrors.js';

function normalizeYear(value, fallbackValue) {
  const parsedYear = Number(value);

  if (Number.isInteger(parsedYear)) {
    return parsedYear;
  }

  return Number(fallbackValue);
}

function normalizeMonth(value) {
  const parsedMonth = Number(value);

  if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
    return 1;
  }

  return parsedMonth;
}

function resolveNextDate(currentYear, currentMonth) {
  const absoluteMonth = currentYear * 12 + (currentMonth - 1) + NEXT_TURN_MONTH_INCREMENT;
  const nextYear = Math.floor(absoluteMonth / 12);
  const nextMonth = (absoluteMonth % 12) + 1;

  return {
    nextYear,
    nextMonth
  };
}

async function findSimulationTimelineRow(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, start_year, current_year, current_month, turn_number
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  return simulationRow ?? null;
}

// Upis samo ako je turn_number jos uvijek onaj koji smo procitali (REQ-SW-520).
async function updateSimulationTimeline(simulationId, nextYear, nextMonth, nextTurnNumber, fromTurnNumber) {
  const result = await run(
    `
      UPDATE simulations
      SET current_year = ?, current_month = ?, turn_number = ?, last_turn_at = CURRENT_TIMESTAMP
      WHERE id = ? AND turn_number = ?;
    `,
    [nextYear, nextMonth, nextTurnNumber, simulationId, fromTurnNumber]
  );

  if (Number(result.changes) !== 1) {
    throw conflictError(
      `Potez ${fromTurnNumber} je vec obracunat (trenutni potez nije ${fromTurnNumber}).`,
      'turn_already_processed'
    );
  }
}

async function resolveNextTurnTimeline(simulationId) {
  const simulationRow = await findSimulationTimelineRow(simulationId);

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }

  const currentYear = normalizeYear(simulationRow.current_year, simulationRow.start_year);
  const currentMonth = normalizeMonth(simulationRow.current_month);
  const currentTurnNumber = Math.max(0, Number(simulationRow.turn_number) || 0);
  const { nextYear, nextMonth } = resolveNextDate(currentYear, currentMonth);

  return {
    currentTurnNumber,
    nextYear,
    nextMonth,
    nextTurnNumber: currentTurnNumber + 1
  };
}

// battleApprovals (Map battleId -> odobrenje) zadaje korisnicki odobren obracun bitaka;
// bez njega se predlozi prihvataju automatski (interni tok i testovi).
async function executeSimulationNextTurn(simulationId, { battleApprovals = null } = {}) {
  await run('BEGIN TRANSACTION;');

  try {
    const { currentTurnNumber, nextYear, nextMonth, nextTurnNumber } = await resolveNextTurnTimeline(simulationId);
    // Odluke koje cekaju potvrdu (REQ-SW-378) a nisu potvrdjene u svom potezu istice.
    await expirePendingDecisions(simulationId, nextTurnNumber);
    await insertRightsAnswers(simulationId, nextTurnNumber);
    await recordTurnSnapshot(simulationId);
    await recordIndustryTurnSnapshot(simulationId, await findSimulationTurn(simulationId));

    await resolveSimulationBattleTurn(
      simulationId,
      { turnNumber: nextTurnNumber, currentYear: nextYear, currentMonth: nextMonth },
      { battleApprovals }
    );
    // Jedinice na mapi (REQ-SW-349, REQ-SW-350, REQ-SW-353, REQ-SW-355): 12 koraka kretanja, zona kontrole,
    // pad gradova, nove bitke susreta i pridruzivanja, dzepovi, pa poraz bez teritorije.
    const turnClock = { turnNumber: nextTurnNumber, currentYear: nextYear, currentMonth: nextMonth };
    const movementResult = await applyMovementTurn(simulationId, turnClock);
    // Konfederacija vraca clanicama njihovu teritoriju; osvojeno nudi tek poslije mira (REQ-SW-772, REQ-SW-807).
    await applyFederalHandover(simulationId, { turnNumber: nextTurnNumber });
    if (movementResult.captured > 0) await resolveTerritorialDefeats(simulationId, turnClock);
    await reconcileUnTerritorialStanding(simulationId, { current_year: nextYear, current_month: nextMonth });
    // Diplomatija (REQ-SW-369): rokovi sporazuma, ultimatuma i poziva u rat, blijedjenje i bonusi odnosa.
    await applyDiplomacyTurn(simulationId, turnClock);
    // Kase budzeta (REQ-SW-307): procenti ispod minimuma obaveza koriguju se pre priliva i odliva poteza.
    await syncSimulationPots(simulationId);
    await correctSimulationBudgetShares(simulationId);
    const turnIncomes = await applyTurnStateBudgetMutations(simulationId);
    // Ministri sa mandatom (REQ-SW-312..314) ulazu cim su svi prilivi poteza (i porez i profit fabrika) u kasama,
    // a pre pada XP-a fabrika i infrastrukture i odrzavanja univerziteta.
    await applyTurnEconomyMutations(simulationId, nextTurnNumber, {
      afterIncome: () => applyMinisterTurns(simulationId, nextTurnNumber - 1)
    });
    await applyTurnEducationMutations(simulationId, nextTurnNumber, turnIncomes);
    await recordTurnIncome(simulationId, nextTurnNumber - 1, turnIncomes);
    await applyArmyReadinessTurnMutations(simulationId, nextTurnNumber, NEXT_TURN_MONTH_INCREMENT);
    await chargeAirBaseUpkeep(simulationId);
    await applyTurnDegradationMutations(simulationId, { year: nextYear, month: nextMonth });

    await updateSimulationTimeline(simulationId, nextYear, nextMonth, nextTurnNumber, currentTurnNumber);
    // AI kompanije: rate, proizvodnja, isporuke, troskovi i operativne politike za novi potez (REQ-SW-165).
    await runProcurementTurn(simulationId);
    await syncSimulationPots(simulationId);

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationById(simulationId);
}

export { executeSimulationNextTurn, resolveNextTurnTimeline, updateSimulationTimeline };
