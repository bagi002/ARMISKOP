import { Link } from 'react-router-dom';
import { summarizeMembers } from '../../../utils/memberStanceUi';
import { Dossier } from '../../komanda';
import { StatTile } from '../../ui';
import ConfederationMembersStanceCard from '../ConfederationMembersStanceCard';
import MemberWeaponLimitsCard from './MemberWeaponLimitsCard';

// Tab Clanice na samoj KF (REQ-SW-673): pregled rizika i stav svake clanice.
function ConfederationOverviewPanel({ simulationId, stateId, record, desk = false }) {
  const summary = summarizeMembers(record?.members);
  if (!summary) return null;
  if (desk) {
    return (
      <div className="ks-split ks-conf-work">
        <Dossier title="Članice i njihov stav" subtitle={`${summary.count} članica · ${summary.loyal} lojalnih · ${summary.separatists} separatističkih`}
          score={`${summary.avgDesire}%`} scoreNote="Prosječna želja za nezavisnošću">
          <div className="ks-kin-detail">
            <p>Najveći rizik je {summary.riskiest.name} · separatizam {summary.riskiest.separatism}%.</p>
            <p>Stav članica se mijenja kroz zahtjeve i doprinos, osim stalnog stava iz scenarija.</p>
            <ConfederationMembersStanceCard simulationId={simulationId} stateId={stateId} record={record} />
          </div>
        </Dossier>
        <Dossier title="Pravila i naoružanje" subtitle={`Konfederacija · ${record.year}`}>
          <div className="ks-kin-detail">
            <Link to={`/simulations/${simulationId}/states/${stateId}?tab=economy&view=confederation`}>Pravila republika u Ekonomiji</Link>
            <MemberWeaponLimitsCard simulationId={simulationId} stateId={stateId} members={record.members} />
          </div>
        </Dossier>
      </div>
    );
  }
  return (
    <div className="conf-panel">
      <header className="conf-hero">
        <div className="conf-hero-title">
          <span className="conf-eyebrow">Konfederacija · {record.year}</span>
          <h2>Članice i njihov stav</h2>
          <p className="ui-muted">
            Stav članica se mijenja sam kroz zahtjeve i doprinos (osim stalnog stava iz scenarija). Pravila prava i vojske su na{' '}
            <Link to={`/simulations/${simulationId}/states/${stateId}?tab=economy&view=confederation`}>Ekonomiji → Pravila republika</Link>.
          </p>
        </div>
        <div className="conf-hero-stats">
          <StatTile label="Članica" value={summary.count} hint={`${summary.loyal} lojalnih`} />
          <StatTile label="Separatističke" value={summary.separatists} tone={summary.separatists ? 'red' : 'green'}
            hint="želja 70% i više" />
          <StatTile label="Prosjecna želja" value={`${summary.avgDesire}%`} hint="za nezavisnošću" />
          <StatTile label="Najveći rizik" value={summary.riskiest.name} tone={summary.riskiest.independenceDesire >= 70 ? 'red' : 'neutral'}
            hint={`separatizam ${summary.riskiest.separatism}%`} />
        </div>
      </header>
      <MemberWeaponLimitsCard simulationId={simulationId} stateId={stateId} members={record.members} />
      <ConfederationMembersStanceCard simulationId={simulationId} stateId={stateId} record={record} />
    </div>
  );
}

export default ConfederationOverviewPanel;
