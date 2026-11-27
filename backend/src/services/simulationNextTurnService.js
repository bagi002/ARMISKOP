import { applyPeaceNegotiationTurn } from './peace/peaceNegotiationAi.js';
import { executeSimulationNextTurn, resolveNextTurnTimeline } from '../repositories/simulationTurnRepository.js';
import { findSimulationById } from '../repositories/simulationRepository.js';
import { runCompanyBoard } from './companies/companyAgentKernel.js';
import { processTenderDeadlines } from './companies/tenderDeadlineService.js';
import { generateChronicleEdition } from './chronicle/simulationChronicleService.js';
import { applyGeneralTurns } from './general/generalTurnService.js';
import { applyDefenseTurns } from './defense/defenseTurnService.js';
import { applyPremierTurns } from './premier/premierTurnService.js';
import { applyCabinetTurns } from './cabinet/cabinetTurnService.js';
import { applyUnificationTurn } from './diplomacy/unificationTurnService.js';
import { applyAiStateTurn } from './multiplayer/aiStateTurnService.js';
import { repairAiGovernance } from './government/aiGovernanceRepairService.js';
import { syncConfederationMemberWars } from './confederation/confederationMemberWarSyncService.js';
import { insertCurrentOfferAnswers } from '../repositories/diplomacy/offerAnswerRepository.js';
import { listNextTurnBattleProposals } from '../repositories/simulationBattleRoundPreviewRepository.js';
import { conflictError, validationError } from './warErrors.js';
import { ensureObjectPayload, parsePositiveInteger } from './simulationWarValidation.js';
import { parseExpectedTurnNumber, runTurnExclusive } from './simulationTurnGuard.js';

function normalizeLossEntries(value, label) {
  if (value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw validationError(`${label} moraju biti lista stavki.`, 'invalid_round_losses');
  }

  return value.map((entry) => {
    const lostQuantity = Number(entry?.lostQuantity);

    if (!Number.isInteger(lostQuantity) || lostQuantity < 0) {
      throw validationError(`${label}: izgubljena kolicina mora biti nenegativan ceo broj.`, 'round_loss_out_of_range');
    }

    return { stackId: parsePositiveInteger(entry?.stackId, `${label}: ID stacka`), lostQuantity };
  });
}

function normalizeBattleRoundApproval(entry) {
  const approval = ensureObjectPayload(entry);
  const frontPositionAfter = Number(approval.frontPositionAfter);

  if (typeof approval.snapshotToken !== 'string' || approval.snapshotToken.length === 0) {
    throw validationError('Odobrenje kruga mora sadrzati token predloga.', 'round_snapshot_token_required');
  }

  if (!Number.isInteger(frontPositionAfter)) {
    throw validationError('Linija fronta mora biti ceo broj km2.', 'round_front_out_of_range');
  }

  return {
    battleId: parsePositiveInteger(approval.battleId, 'ID bitke'),
    snapshotToken: approval.snapshotToken,
    frontPositionAfter,
    attackerLosses: normalizeLossEntries(approval.attackerLosses, 'Gubici napadaca'),
    defenderLosses: normalizeLossEntries(approval.defenderLosses, 'Gubici odbrane')
  };
}

function normalizeBattleApprovals(payloadValue) {
  const battleRounds = payloadValue?.battleRounds;

  if (battleRounds === undefined || battleRounds === null) {
    return null;
  }

  if (!Array.isArray(battleRounds)) {
    throw validationError('battleRounds mora biti lista odobrenih krugova.', 'invalid_round_approvals');
  }

  const approvals = new Map();

  for (const approval of battleRounds.map(normalizeBattleRoundApproval)) {
    if (approvals.has(approval.battleId)) {
      throw validationError('Ista bitka je odobrena vise puta.', 'duplicate_round_approval');
    }

    approvals.set(approval.battleId, approval);
  }

  return approvals;
}

async function getNextTurnBattlePreviewRecord(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const timeline = await resolveNextTurnTimeline(simulationId);

  return {
    simulationId,
    turnNumber: timeline.nextTurnNumber - 1,
    nextYear: timeline.nextYear,
    nextMonth: timeline.nextMonth,
    battles: await listNextTurnBattleProposals(simulationId, timeline.nextTurnNumber)
  };
}

// Preko API-ja sledeci potez sa aktivnim bitkama zahteva korisnicki odobren obracun svake bitke.
// Isti potez se ne obracunava dvaput: zakljucavanje po simulaciji + ocekivani broj poteza (REQ-SW-520).
async function executeSimulationNextTurnRecord(simulationIdValue, payloadValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const battleApprovals = normalizeBattleApprovals(payloadValue);
  const expectedTurnNumber = parseExpectedTurnNumber(payloadValue);
  return runTurnExclusive(simulationId, expectedTurnNumber, () => runNextTurn(simulationId, battleApprovals));
}

async function runNextTurn(simulationId, battleApprovals) {
  if (!battleApprovals) {
    const { nextTurnNumber } = await resolveNextTurnTimeline(simulationId);
    const pendingBattles = await listNextTurnBattleProposals(simulationId, nextTurnNumber);

    if (pendingBattles.length > 0) {
      throw conflictError(
        'U ovom potezu postoje bitke ciji obracun mora biti pregledan i odobren.',
        'battle_round_approval_required'
      );
    }
  }

  {
    const timing = process.env.ARMISKOP_TURN_TIMING === '1';
    const started = timing ? Date.now() : 0;
    await executeSimulationNextTurn(simulationId, { battleApprovals: battleApprovals ?? new Map() });
    if (timing) console.info(`[turn-timing] Osnovni obracun poteza: ${Date.now() - started}ms`);
  }
  // Potez je vec upisan: greska jedne AI faze ne preskace ostale (REQ-SW-455).
  // Neizabrani tenderi dobijaju najbolju ponudu pre sjednice uprave (REQ-SW-289).
  await runPhase('Tenderi nisu obradjeni', () => processTenderDeadlines(simulationId));
  // Sjednica uprave AI kompanija posle commit-a obracuna (REQ-SW-165, REQ-SW-169).
  await runPhase('Sjednica uprave nije odrzana', () => runCompanyBoard(simulationId));
  // AI KF/drzava bez mandata ili generali na pogresnoj drzavi — oporavak prije potrosnje (REQ-SW-689).
  await runPhase('AI vlada nije oporavljena', () => repairAiGovernance(simulationId));
  // Clanice KF: ulazak u rat / proglasavanje nezavisnosti po stavu (REQ-SW-694).
  await runPhase('Clanice KF nisu uskladjene sa ratovima', () => syncConfederationMemberWars(simulationId, { allowDeclare: true }));
  // Ministar unutrasnjih poslova bira premijera kada je funkcija prazna (REQ-SW-430).
  await runPhase('Nasljednik premijera nije izabran', () => applyCabinetTurns(simulationId, 'succession'));
  // Premijer prije ministra odbrane: imenovanja, profil, budzet vlade, mandati ministara (REQ-SW-410).
  await runPhase('Premijeri nisu odradili potez', () => applyPremierTurns(simulationId, 'before'));
  // Ministar finansija posle budzeta vlade: prenosi, otplata, krediti (REQ-SW-424).
  await runPhase('Ministri finansija nisu odradili potez', () => applyCabinetTurns(simulationId, 'finance'));
  // Ministar odbrane prije generala: nova vojska, generali i ciljevi, baze, raspodjela budzeta (REQ-SW-403).
  await runPhase('Ministri odbrane nisu odradili potez', () => applyDefenseTurns(simulationId));
  // Generali vojski posle commit-a; naredjenja se izvrsavaju u sledecem obracunu (REQ-SW-391).
  await runPhase('Generali nisu odradili potez', () => applyGeneralTurns(simulationId));
  // Rat i mir iz vlade posle generala: predlozi rata, ponude mira i odgovori premijera (REQ-SW-419..421).
  await runPhase('Premijeri nisu odlucili o ratu i miru', () => applyPremierTurns(simulationId, 'after'));
  // Ministar spoljnih poslova, okupirani gradovi i ustanak, pa saglasnost na zahtjeve (REQ-SW-424, REQ-SW-434).
  await runPhase('Spoljni i unutrasnji ministri nisu odradili potez', () => applyCabinetTurns(simulationId, 'foreign'));
  // AI drzave u partijama sa igracima: odgovori na predloge igraca i zatvaranje svih svojih odluka (REQ-SW-574).
  await runPhase('AI drzave nisu odlucile', () => applyAiStateTurn(simulationId));
  // Pregovori o miru: zastarjeli se zatvaraju, AI drzave odgovaraju na runde (REQ-SW-609).
  await runPhase('Pregovori o miru nisu obradjeni', () => applyPeaceNegotiationTurn(simulationId));
  // Ujedinjenja posle svih petlji po drzavama, prije hronike (REQ-SW-643).
  await runPhase('Ujedinjenja nisu obradjena', () => applyUnificationTurn(simulationId));
  // Odgovor ili istek roka svake ponude drzave igraca stize kao depesa (REQ-SW-681).
  await runPhase('Depese o odgovorima na ponude nisu poslate', () => insertCurrentOfferAnswers(simulationId));
  // Izdanje hronike; greska ne obara vec upisan potez, izdanje se dopuni pri prvom citanju (REQ-SW-240).
  await runPhase('Hronika nije generisana', () => generateChronicleEdition(simulationId));
  return findSimulationById(simulationId);
}

async function runPhase(label, phase) {
  const timing = process.env.ARMISKOP_TURN_TIMING === '1';
  const started = timing ? Date.now() : 0;
  try {
    await phase();
  } catch (error) {
    console.error(`${label}:`, error);
  } finally {
    if (timing) console.info(`[turn-timing] ${label}: ${Date.now() - started}ms`);
  }
}

export { executeSimulationNextTurnRecord, getNextTurnBattlePreviewRecord };
