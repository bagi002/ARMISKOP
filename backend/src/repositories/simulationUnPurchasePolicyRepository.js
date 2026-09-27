import { buildUnPurchasePolicy } from '../models/unPurchasePolicyModel.js';
import { resolveUnMemberPolicyState } from './simulationUnPolicyReadRepository.js';

async function loadUnPurchasePolicyForState(simulationId, stateId) {
  return buildUnPurchasePolicy(await resolveUnMemberPolicyState(simulationId, stateId));
}

export { loadUnPurchasePolicyForState };
