import RelationsTreatyDesk from './RelationsTreatyDesk';
import KinSupportCard from '../../kin/KinSupportCard';
import ConfederationOverviewPanel from '../confederation/ConfederationOverviewPanel';
import MemberConfederationPanel from '../confederation/MemberConfederationPanel';
import RelationsArchive from './RelationsArchive';
import RelationsEmbassies from './RelationsEmbassies';

function buildRelationsTabs(record, canAct) {
  return [
    { key: 'states', label: 'Države' },
    record.confederationMembership || record.confederationMembers
      ? { key: 'confederation', label: record.confederationMembership ? 'Konfederacija' : 'Članice', badge: record.confederationMembership ? null : record.confederationMembers.members.length }
      : null,
    { key: 'embassies', label: 'Ambasade', badge: record.hostedEmbassies?.length || null, hint: 'Broj stranih ambasada u ovoj državi' },
    canAct ? { key: 'kin', label: 'Sunarodnici' } : null,
    { key: 'archive', label: 'Istorija' }
  ].filter(Boolean);
}

// Tabovi Odnosa pored registra država, isti za postojeći prikaz i Komandni sto (REQ-SW-680, REQ-SW-1285).
function RelationsPanel({ panel, simulationId, stateId, record, names, cityNames, access, canAct, onChanged, onCancelAlliance, busy, desk = false }) {
  if (panel === 'confederation' && record.confederationMembership) {
    return (
      <MemberConfederationPanel simulationId={simulationId} stateId={stateId}
        membership={record.confederationMembership} members={record.confederationMembers} desk={desk} canAct={canAct} onChanged={onChanged} />
    );
  }
  if (panel === 'confederation') return <ConfederationOverviewPanel simulationId={simulationId} stateId={stateId} record={record.confederationMembers} desk={desk} canAct={canAct} />;
  if (panel === 'embassies') {
    return <RelationsEmbassies simulationId={simulationId} stateId={stateId} record={record} desk={desk} access={access} canAct={canAct} onChanged={onChanged} />;
  }
  if (panel === 'kin') return <KinSupportCard simulationId={simulationId} stateId={stateId} desk={desk} />;
  if (panel === 'treaties') {
    return <RelationsTreatyDesk treaties={record.treaties} {...{ names, access, canAct, stateId, busy, onCancelAlliance }} />;
  }
  if (panel === 'archive') return <RelationsArchive record={record} names={names} cityNames={cityNames} access={access} desk={desk} />;
  return null;
}

export { buildRelationsTabs };
export default RelationsPanel;
