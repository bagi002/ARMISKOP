import ConfederationMembersDesk from './ConfederationMembersDesk';

// Tab Clanice na samoj KF (REQ-SW-673): pregled rizika i stav svake clanice.
function ConfederationOverviewPanel({ simulationId, stateId, record, colors, canAct }) {
  if (!record?.members?.length) return null;
  return <ConfederationMembersDesk key={`${simulationId}/${stateId}`} {...{ simulationId, stateId, members: record.members, colors, canAct }} />;
}

export default ConfederationOverviewPanel;
