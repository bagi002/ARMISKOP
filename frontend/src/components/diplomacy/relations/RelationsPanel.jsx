import ConfederationOverviewPanel from '../confederation/ConfederationOverviewPanel';
import MemberConfederationPanel from '../confederation/MemberConfederationPanel';
import RelationsArchive from './RelationsArchive';

// Listovi Odnosa pored registra država: članice konfederacije i arhiva. Sporazumi, ambasada i sunarodnici su u dosijeu
// države (REQ-SW-1364).
function RelationsPanel({ panel, simulationId, stateId, record, names, cityNames, access, canAct, onChanged }) {
  if (panel === 'confederation' && record.confederationMembership) {
    return (
      <MemberConfederationPanel simulationId={simulationId} stateId={stateId}
        membership={record.confederationMembership} members={record.confederationMembers} canAct={canAct} onChanged={onChanged} />
    );
  }
  if (panel === 'confederation') {
    const colors = new Map((record.relations ?? []).map((entry) => [String(entry.stateId), entry.color]));
    return <ConfederationOverviewPanel simulationId={simulationId} stateId={stateId} record={record.confederationMembers} colors={colors} canAct={canAct} />;
  }
  if (panel === 'archive') return <RelationsArchive record={record} names={names} cityNames={cityNames} access={access} />;
  return null;
}

export default RelationsPanel;
