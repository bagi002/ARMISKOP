import { Link } from 'react-router-dom';
import { summarizeMembers } from '../../../utils/memberStanceUi';
import { StatTile } from '../../ui';
import ConfederationMembersStanceCard from '../ConfederationMembersStanceCard';
import MemberWeaponLimitsCard from './MemberWeaponLimitsCard';

// Tab Clanice na samoj KF (REQ-SW-673): pregled rizika i stav svake clanice.
function ConfederationOverviewPanel({ simulationId, stateId, record }) {
  const summary = summarizeMembers(record?.members);
  if (!summary) return null;
  return (
    <div className="conf-panel">
      <header className="conf-hero">
        <div className="conf-hero-title">
          <span className="conf-eyebrow">Konfederacija · {record.year}</span>
          <h2>Clanice i njihov stav</h2>
          <p className="ui-muted">
            Stav clanica se mijenja sam kroz zahtjeve i doprinos (osim stalnog stava iz scenarija). Pravila prava i vojske su na{' '}
            <Link to={`/simulations/${simulationId}/states/${stateId}?tab=economy&view=confederation`}>Ekonomiji → Pravila republika</Link>.
          </p>
        </div>
        <div className="conf-hero-stats">
          <StatTile label="Clanica" value={summary.count} hint={`${summary.loyal} lojalnih`} />
          <StatTile label="Separatisticke" value={summary.separatists} tone={summary.separatists ? 'red' : 'green'}
            hint="zelja 70% i vise" />
          <StatTile label="Prosjecna zelja" value={`${summary.avgDesire}%`} hint="za nezavisnoscu" />
          <StatTile label="Najveci rizik" value={summary.riskiest.name} tone={summary.riskiest.independenceDesire >= 70 ? 'red' : 'neutral'}
            hint={`separatizam ${summary.riskiest.separatism}%`} />
        </div>
      </header>
      <MemberWeaponLimitsCard simulationId={simulationId} stateId={stateId} members={record.members} />
      <ConfederationMembersStanceCard simulationId={simulationId} stateId={stateId} record={record} />
    </div>
  );
}

export default ConfederationOverviewPanel;
