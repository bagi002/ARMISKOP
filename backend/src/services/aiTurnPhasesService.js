import { all, run } from '../config/database.js';
import { applyPeaceNegotiationTurn } from './peace/peaceNegotiationAi.js';
import { applyUprisingMediationTurn } from './peace/uprisingMediationService.js';
import { applyUprisingAdmissionTurn } from './confederation/uprisingAdmissionService.js';
import { runCompanyBoard } from './companies/companyAgentKernel.js';
import { processTenderDeadlines } from './companies/tenderDeadlineService.js';
import { generateChronicleEdition } from './chronicle/simulationChronicleService.js';
import { applyGeneralTurns } from './general/generalTurnService.js';
import { applyDefenseTurns } from './defense/defenseTurnService.js';
import { applyExileBudgetTurn } from './exile/exileBudgetService.js';
import { applyPremierTurns } from './premier/premierTurnService.js';
import { applyInvestmentReviews } from './premier/investment/investmentReviewService.js';
import { applyCabinetTurns } from './cabinet/cabinetTurnService.js';
import { applyUnificationTurn } from './diplomacy/unificationTurnService.js';
import { applyAiStateTurn } from './multiplayer/aiStateTurnService.js';
import { repairAiGovernance } from './government/aiGovernanceRepairService.js';
import { syncConfederationMemberWars } from './confederation/confederationMemberWarSyncService.js';
import { insertCurrentOfferAnswers } from '../repositories/diplomacy/offerAnswerRepository.js';
import { withdrawForeignParticipants } from './independenceWar/independenceForeignWithdrawalService.js';
import { returnInvalidDeployments } from './alliedDeployment/deploymentReturnService.js';
import { completeTurnReports } from './turnReport/turnReportCapture.js';
import { applyIndependenceAidTurn } from './independenceWar/independenceAidService.js';

// AI faze poteza posle commit-a osnovnog obracuna (REQ-SW-455, REQ-SW-723). Kada se proces prekine usred faza
// (restart servera), oznaka simulations.ai_phases_turn ostane manja od turn_number, pa se faze tog poteza
// dovrse na pocetku sledeceg obracuna - inace premijer, ministri, generali i odgovori AI drzava izostanu
// (npr. zahtjev igraca AI konfederaciji istekne bez odgovora).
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

async function readAiPhaseState(simulationId) {
  const [row] = await all('SELECT turn_number, ai_phases_turn FROM simulations WHERE id = ?;', [simulationId]);
  return row ? { turnNumber: Number(row.turn_number), doneTurn: row.ai_phases_turn === null ? null : Number(row.ai_phases_turn) } : null;
}

async function markAiPhasesDone(simulationId, turnNumber) {
  await run('UPDATE simulations SET ai_phases_turn = ? WHERE id = ?;', [turnNumber, simulationId]);
}

async function runAiTurnPhases(simulationId, reportPhase) {
  const state = await readAiPhaseState(simulationId);
  // Koraci stižu igraču redom kojim se grupe faza izvršavaju i nose samo naziv grupe (REQ-SW-1454).
  const reportStep = (step) => reportPhase?.('decisions', step);
  // Potez je vec upisan: greska jedne AI faze ne preskace ostale (REQ-SW-455).
  reportStep('companies');
  // Neizabrani tenderi dobijaju najbolju ponudu pre sjednice uprave (REQ-SW-289).
  await runPhase('Tenderi nisu obrađeni', () => processTenderDeadlines(simulationId));
  // Sjednica uprave AI kompanija posle commit-a obracuna (REQ-SW-165, REQ-SW-169).
  await runPhase('Sjednica uprave nije održana', () => runCompanyBoard(simulationId));
  reportStep('governments');
  // AI KF/drzava bez mandata ili generali na pogresnoj drzavi — oporavak prije potrosnje (REQ-SW-689).
  await runPhase('AI vlada nije oporavljena', () => repairAiGovernance(simulationId));
  // Treće države izlaze iz ratova za nezavisnost i ustanaka, uz povratak zauzetog (REQ-SW-905, REQ-SW-906).
  await runPhase('Treće države nisu povučene iz ratova za nezavisnost', () => withdrawForeignParticipants(simulationId));
  // Jedinice poslate savezniku: unistene se zatvaraju, a bez saveza se vracaju (REQ-SW-940).
  await runPhase('Poslate jedinice nisu provjerene', () => returnInvalidDeployments(simulationId));
  // Clanice KF: ulazak u rat / proglasavanje nezavisnosti po stavu (REQ-SW-694).
  await runPhase('Članice KF nisu usklađene sa ratovima', () => syncConfederationMemberWars(simulationId, { allowDeclare: true }));
  // Ministar unutrasnjih poslova bira premijera kada je funkcija prazna (REQ-SW-430).
  await runPhase('Nasljednik premijera nije izabran', () => applyCabinetTurns(simulationId, 'succession'));
  // Premijer prije ministra odbrane: imenovanja, profil, budzet vlade, mandati ministara (REQ-SW-410).
  await runPhase('Premijeri nisu odradili potez', () => applyPremierTurns(simulationId, 'before'));
  // Godišnji pregled ulaganja poslije budžeta vlade: vrijednost posljednjeg EUR i upozorenje (REQ-SW-1665..1667).
  await runPhase('Godišnji pregled ulaganja nije urađen', () => applyInvestmentReviews(simulationId));
  // Ministar finansija posle budzeta vlade: prenosi, otplata, krediti (REQ-SW-424).
  await runPhase('Ministri finansija nisu odradili potez', () => applyCabinetTurns(simulationId, 'finance'));
  // Vlada u egzilu: novac iz kasa bez namjene ide Vojsci prije podjele vojnog budzeta (REQ-SW-761).
  await runPhase('Budžet vlada u egzilu nije usmjeren', () => applyExileBudgetTurn(simulationId));
  reportStep('army');
  // Ministar odbrane prije generala: nova vojska, generali i ciljevi, baze, raspodjela budzeta (REQ-SW-403).
  await runPhase('Ministri odbrane nisu odradili potez', () => applyDefenseTurns(simulationId));
  // Generali vojski posle commit-a; naredjenja se izvrsavaju u sledecem obracunu (REQ-SW-391).
  await runPhase('Generali nisu odradili potez', () => applyGeneralTurns(simulationId));
  reportStep('diplomacy');
  // Rat i mir iz vlade posle generala: predlozi rata, ponude mira i odgovori premijera (REQ-SW-419..421).
  await runPhase('Premijeri nisu odlučili o ratu i miru', () => applyPremierTurns(simulationId, 'after'));
  // Ministar spoljnih poslova, okupirani gradovi i ustanak, pa saglasnost na zahtjeve (REQ-SW-424, REQ-SW-434).
  await runPhase('Spoljni i unutrašnji ministri nisu odradili potez', () => applyCabinetTurns(simulationId, 'foreign'));
  // AI drzave u partijama sa igracima: odgovori na predloge igraca i zatvaranje svih svojih odluka (REQ-SW-574).
  await runPhase('Neigračke države nisu odlučile', () => applyAiStateTurn(simulationId));
  // Pomoc trecih drzava u ratovima za nezavisnost: novac, naoruzanje, dobrovoljci (REQ-SW-907).
  await runPhase('Pomoć u ratovima za nezavisnost nije poslata', () => applyIndependenceAidTurn(simulationId));
  // Pregovori o miru: zastarjeli se zatvaraju, AI drzave odgovaraju na runde (REQ-SW-609).
  await runPhase('Posredovanje u ustancima nije obrađeno', () => applyUprisingMediationTurn(simulationId));
  // Poslije mira AI konfederacija trazi prijem ustanika na teritoriji clanice (REQ-SW-806).
  await runPhase('Prijem ustanika u konfederaciju nije obrađen', () => applyUprisingAdmissionTurn(simulationId));
  await runPhase('Pregovori o miru nisu obrađeni', () => applyPeaceNegotiationTurn(simulationId));
  // Ujedinjenja posle svih petlji po drzavama, prije hronike (REQ-SW-643).
  await runPhase('Ujedinjenja nisu obrađena', () => applyUnificationTurn(simulationId));
  // Rat, ultimatum ili ujedinjenje iz ovih faza mogu prekinuti savez (REQ-SW-940).
  await runPhase('Poslate jedinice nisu vraćene', () => returnInvalidDeployments(simulationId));
  // Odgovor ili istek roka svake ponude drzave igraca stize kao depesa (REQ-SW-681).
  await runPhase('Depeše o odgovorima na ponude nisu poslate', () => insertCurrentOfferAnswers(simulationId));
  // Izdanje hronike; greska ne obara vec upisan potez, izdanje se dopuni pri prvom citanju (REQ-SW-240).
  reportPhase?.('chronicle');
  await runPhase('Hronika nije generisana', () => generateChronicleEdition(simulationId));
  // Izvještaj igraču: kasa, propale stavke i stanje države poslije svih odluka (REQ-SW-1382).
  await runPhase('Izvještaj poteza nije sastavljen', () => completeTurnReports(simulationId));
  if (state) await markAiPhasesDone(simulationId, state.turnNumber);
}

// Nova partija (NULL) se ne nadoknadjuje; samo potez ciji je osnovni obracun upisan, a AI faze nisu dovrsene.
async function catchUpAiTurnPhases(simulationId) {
  const state = await readAiPhaseState(simulationId);
  if (!state || state.doneTurn === null || state.doneTurn >= state.turnNumber) return false;
  console.warn(`AI faze poteza ${state.turnNumber} nisu dovršene (prekinut obračun): dovršavam prije sljedećeg poteza.`);
  await runAiTurnPhases(simulationId);
  return true;
}

export { catchUpAiTurnPhases, runAiTurnPhases };
