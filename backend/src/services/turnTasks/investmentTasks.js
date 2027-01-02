import { describeTrigger } from '../../../../shared/government/index.js';
import { TASK_URGENCY } from '../../../../shared/turnTasks/turnTaskPolicy.js';
import { listInvestmentReviews } from '../../repositories/premier/investmentReviewRepository.js';

// Upozorenje premijera u spisku „Za ovaj potez“ (REQ-SW-1667): samo kad je novo, godinu dana od pregleda.
const SHOWN_TURNS = 4;

async function investmentTasks({ states, turnNumber }) {
  const tasks = [];
  for (const state of states) {
    const [latest] = await listInvestmentReviews(state.id, 1);
    if (!latest?.isNew || turnNumber >= latest.turnNumber + SHOWN_TURNS) continue;
    const [reason] = latest.warning.reasons;
    tasks.push({
      key: `investment:${state.id}:${latest.year}`, source: 'investment', urgency: TASK_URGENCY.BETTER, severity: 1,
      deadlineTurn: null, stateId: state.id,
      title: `Premijer: ulaganje gubi smisao. ${describeTrigger(latest.warning.triggers[0], latest)}`,
      detail: reason?.text ?? '', target: { type: reason?.target ?? 'schooling', id: state.id }
    });
  }
  return tasks;
}

export { investmentTasks };
