// Fasad AI kompanije (REQ-SW-692): ucenje u potezu i sjednica posle commit-a dijele isti kontekstni ugovor.
import { processLearning } from '../procurementTurn/turnLearning.js';
import { runCompanyBoardMeeting } from './companyBoardService.js';

async function learnCompanyTurn(context) {
  return processLearning(context);
}

async function runCompanyBoard(simulationId) {
  return runCompanyBoardMeeting(simulationId);
}

export { learnCompanyTurn, runCompanyBoard };
