import { detectChronicleChanges } from '../../chronicle/chronicleDetectors.js';
import { detectEconomyChanges } from '../../chronicle/chronicleEconomyDetectors.js';
import { detectCompanyCredit, detectFactoryChanges, detectTopFactoryInvestment } from '../../chronicle/chronicleFactoryDetectors.js';
import { findTopFactoryInvestment } from '../../repositories/simulationFactoryInvestmentRepository.js';
import { detectFinanceChanges } from '../../chronicle/chronicleFinanceDetectors.js';
import { detectIndustryChanges } from '../../chronicle/chronicleIndustryDetectors.js';
import { detectMarketChanges } from '../../chronicle/chronicleMarketDetectors.js';
import { detectPoliticsChanges } from '../../chronicle/chroniclePoliticsDetectors.js';
import { buildTurnLeaders } from '../../chronicle/chronicleTurnLeaders.js';
import { findLargestDeliveryAfter, listChronicleContractsAfter } from '../../repositories/simulationChronicleIndustryRepository.js';
import { listChronicleLedger, listChronicleTransfersAfter } from '../../repositories/simulationChronicleFinanceRepository.js';
import { listActivatedFormationGroups } from '../../repositories/simulationChronicleMilitaryRepository.js';
import { detectActivatedUnits } from '../../chronicle/chronicleFormationDetectors.js';

// Dogadjaji iz poredjenja snimaka i iz knjiga zatvorenog poteza (REQ-SW-239, REQ-SW-274..279, REQ-SW-282..284, REQ-SW-302).
async function collectChronicleChangeEvents(simulationId, turnNumber, previousSnapshot, snapshot) {
  const knownContractId = previousSnapshot?.industry?.maxContractId;
  const knownTransferId = previousSnapshot?.finance?.maxTransferId;
  const knownDeliveryId = previousSnapshot?.industry?.maxDeliveryId;
  const contracts = Number.isFinite(knownContractId) ? await listChronicleContractsAfter(simulationId, knownContractId, turnNumber - 1) : [];
  const transfers = Number.isFinite(knownTransferId) ? await listChronicleTransfersAfter(simulationId, knownTransferId) : [];
  const delivery = Number.isFinite(knownDeliveryId) ? await findLargestDeliveryAfter(simulationId, knownDeliveryId) : null;
  const ledger = previousSnapshot ? await listChronicleLedger(simulationId, turnNumber - 1) : [];
  const topFactory = previousSnapshot ? await findTopFactoryInvestment(simulationId, turnNumber - 1) : null;
  const formerFormations = Object.keys(previousSnapshot?.military?.formations ?? {}).map(Number);
  const activatedUnits = await listActivatedFormationGroups(simulationId, formerFormations);
  return [
    ...detectChronicleChanges(previousSnapshot, snapshot, turnNumber),
    ...detectIndustryChanges(previousSnapshot, snapshot, contracts, turnNumber),
    ...detectMarketChanges(previousSnapshot, snapshot, delivery, turnNumber),
    ...detectFactoryChanges(previousSnapshot, snapshot, turnNumber),
    ...detectCompanyCredit(previousSnapshot, snapshot, turnNumber),
    ...detectTopFactoryInvestment(topFactory, turnNumber),
    ...detectActivatedUnits(activatedUnits, turnNumber),
    ...detectFinanceChanges(previousSnapshot, { transfers, ledger }, turnNumber),
    ...detectPoliticsChanges(previousSnapshot, snapshot, turnNumber),
    ...detectEconomyChanges(previousSnapshot, snapshot, turnNumber),
    ...buildTurnLeaders(previousSnapshot, snapshot, turnNumber)
  ];
}

export { collectChronicleChangeEvents };
