import { CONTRIBUTION_BASIS_LABEL } from '../../../utils/memberRightsUi';
import { Link } from 'react-router-dom';
import {
  describeControl,
  describeDesire,
  describeKfAttitude,
  describeLeverageMode,
  describeStanceOrigin,
  describeStrength,
  signed
} from '../../../utils/memberStanceUi';
import { Dossier, DossierSection, ReadOnlyNote } from '../../komanda';
import DashCard from '../../state/DashCard';
import ConfederationMembersStanceCard from '../ConfederationMembersStanceCard';
import MemberStanceGauges from '../MemberStanceGauges';
import RightsNegotiationStatus from '../RightsNegotiationStatus';
import MemberRightsList from './MemberRightsList';
import MemberRightsProposal from './MemberRightsProposal';
import MemberWeaponLimitsCard from './MemberWeaponLimitsCard';

function StanceCard({ membership, own }) {
  const origin = describeStanceOrigin(own);
  return (
    <DashCard title="Tvoj stav prema KF" meta={origin.meta} className="conf-card">
      <MemberStanceGauges powerBias={membership.powerBias} independenceDesire={membership.independenceDesire} />
      <p className="conf-hint">{origin.text}</p>
    </DashCard>
  );
}

function AttitudeCard({ own }) {
  const mode = describeLeverageMode(own?.leverageMode);
  return (
    <DashCard title="Stav KF prema tebi" meta={own ? `separatizam ${own.separatism}%` : null} className="conf-card">
      {own ? (
        <>
          <p className={`conf-mode tone-text-${mode.tone}`}>{mode.label}</p>
          <ul className="conf-effects">
            {describeKfAttitude(own).map((effect) => (
              <li key={effect.text} className={`tone-text-${effect.tone}`}>{effect.text}</li>
            ))}
          </ul>
          <p className="conf-hint">KF se opire ustupcima, a nezavisnosti još više; popusta srazmjerno tvojoj snazi prema ostalim članicama, težnji i odnosu, i to postepeno.</p>
        </>
      ) : <p className="ui-muted">Nema podataka o stavu KF.</p>}
    </DashCard>
  );
}

function MemberConfederationPanel({ simulationId, stateId, membership, members, canAct, onChanged }) {
  if (!membership) return null;
  const own = members?.members?.find((entry) => Number(entry.stateId) === Number(stateId)) ?? null;
  const relation = Math.round(Number(membership.relationToConfederation) || 0);
  const proposal = canAct ? <MemberRightsProposal key={stateId} simulationId={simulationId} stateId={stateId}
    pending={membership.negotiation?.status === 'pending'} onChanged={onChanged} /> : <ReadOnlyNote>Prava članice mijenja igrač koji je vodi.</ReadOnlyNote>;
  return (
    <div className="ks-split ks-conf-work">
      <Dossier title={membership.confederationName} score={signed(relation)} scoreNote="Odnos prema KF" subtitle="Prava i doprinos članice" actions={proposal}>
        <div className="ks-kin-detail">
          <dl className="ks-kin-facts">
            <div><dt>Doprinos KF</dt><dd>{membership.contributionPercent}%</dd></div>
            <div><dt>Politika KF</dt><dd title={membership.confederationPolicy?.description}>{membership.confederationPolicy?.label ?? '—'}</dd></div>
            <div><dt>Sljedeći pregovor</dt><dd>{membership.nextRightsDemand?.label ?? membership.nextRightsDemand?.year ?? '—'}</dd></div>
          </dl>
          <DossierSection title="Prava u konfederaciji">
            <MemberRightsList membership={membership} />
            <RightsNegotiationStatus negotiation={membership.negotiation} />
            <p>Redovni pregovor je u januaru svake godine.</p>
          </DossierSection>
          <p>{CONTRIBUTION_BASIS_LABEL}</p>
          <Link to={`/simulations/${simulationId}/states/${membership.confederationId}?tab=economy&view=budgets`}>Budžet KF</Link>
        </div>
      </Dossier>
      <Dossier title="Stavovi i članice" subtitle={own ? describeStrength(own.strength).label : null}>
        <div className="ks-kin-detail">
          <StanceCard membership={membership} own={own} />
          <AttitudeCard own={own} />
          {own ? <p>Snaga {own.strength} · {describeControl(own)?.label} · {describeDesire(membership.independenceDesire).label}</p> : null}
          <Link to={`/simulations/${simulationId}/states/${membership.confederationId}?tab=relations&panel=confederation`}>Otvori konfederaciju</Link>
          <MemberWeaponLimitsCard simulationId={simulationId} stateId={stateId} members={members?.members} />
          <ConfederationMembersStanceCard simulationId={simulationId} stateId={stateId} record={members}
            title={`Sve članice — ${membership.confederationName}`} />
        </div>
      </Dossier>
    </div>
  );
}

export default MemberConfederationPanel;
