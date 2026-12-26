import { summarizeMembers } from '../../../utils/memberStanceUi';
import ConfederationMembersDesk from './ConfederationMembersDesk';

// Tab Clanice na samoj KF (REQ-SW-673): pregled rizika i stav svake clanice.
function ConfederationOverviewPanel({ simulationId, stateId, record, canAct }) {
  const summary = summarizeMembers(record?.members);
  if (!summary) return null;
  return <ConfederationMembersDesk key={`${simulationId}/${stateId}`} {...{ simulationId, stateId, members: record.members, summary, canAct }} />;
}

export default ConfederationOverviewPanel;
