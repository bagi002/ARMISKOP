import { presentImfLoan, presentReparation, presentStateCredit } from '../../models/stateFinanceModel.js';
import {
  listStateCreditRows,
  listStateImfLoanRows,
  listStateReparationRows
} from '../../repositories/simulationStateFinanceReadRepository.js';

async function loadStateDebts(simulationId, stateId) {
  const credits = (await listStateCreditRows(simulationId, stateId)).map((row) => presentStateCredit(row, stateId));
  const reparations = (await listStateReparationRows(simulationId, stateId)).map((row) => presentReparation(row, stateId));
  return {
    imf: (await listStateImfLoanRows(simulationId, stateId)).map(presentImfLoan),
    creditsTaken: credits.filter((credit) => credit.direction === 'taken'),
    creditsGiven: credits.filter((credit) => credit.direction === 'given'),
    reparationsOwed: reparations.filter((entry) => entry.direction === 'taken'),
    reparationsReceived: reparations.filter((entry) => entry.direction === 'given')
  };
}

export { loadStateDebts };
