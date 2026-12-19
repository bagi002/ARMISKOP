import { CONTRIBUTION_BASIS_LABEL } from '../../../utils/memberRightsUi';
import { Link } from 'react-router-dom';
import { describeMemberRules, describeRightsOutcome } from '../../../../../shared/confederation/index.js';
import { groupTreatiesByKind } from '../../../utils/relationsBriefUi';
import { Chip, GamePanel } from '../../ui';

function BriefRow({ label, children }) {
  return (
    <div className="rel-brief-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function WarLine({ simulationId, war, prefix = '' }) {
  return (
    <span className="rel-war">
      {prefix}<strong>{war.enemyNames.join(', ') || 'Protivnik van spiska država'}</strong>{' '}
      <Link to={`/simulations/${simulationId}/wars/${war.warId}`}>{war.name}</Link>
    </span>
  );
}

// Sa kim sam u ratu, sa kim imam koje sporazume i gdje sam prema konfederaciji, bez klika (REQ-SW-680).
function RelationsBrief({ simulationId, stateId, record, names, onSelectState, onOpenConfederation }) {
  const { wars = [], confederationWars = [], confederationMembership: membership } = record;
  const groups = groupTreatiesByKind(stateId, record.treaties ?? [], names);
  const inWar = wars.length + confederationWars.length > 0;

  return (
    <GamePanel className="rel-brief" eyebrow="Stanje" title="Gdje stojimo" accent={inWar ? 'red' : 'none'}>
      <dl>
        <BriefRow label="Rat">
          {inWar ? null : <span className="rel-peace">Nismo u ratu</span>}
          {wars.map((war) => <WarLine key={war.warId} simulationId={simulationId} war={war} />)}
          {confederationWars.map((war) => (
            <WarLine key={war.warId} simulationId={simulationId} war={war} prefix="Preko konfederacije: " />
          ))}
        </BriefRow>
        <BriefRow label="Sporazumi">
          {groups.length ? groups.map((group) => (
            <span key={group.key} className="rel-treaty-group">
              <span className="rel-dim">{group.label}:</span>
              {group.partners.map((partner) => (
                <button key={partner.id} type="button" className="rel-name" onClick={() => onSelectState(partner.id)}>{partner.name}</button>
              ))}
            </span>
          )) : <span className="rel-dim">Nema aktivnih sporazuma</span>}
        </BriefRow>
        {membership ? (
          <BriefRow label="Konfederacija">
            <button type="button" className="rel-name" onClick={onOpenConfederation}>{membership.confederationName}</button>
            <span>doprinos {membership.contributionPercent}{CONTRIBUTION_BASIS_LABEL}</span>
            <span className="rel-dim">{membership.rulesLabel ?? describeMemberRules(membership)}</span>
            {membership.negotiation ? (
              <Chip tone={membership.negotiation.tone}>Predlog: {describeRightsOutcome(membership.negotiation.status).label}</Chip>
            ) : null}
          </BriefRow>
        ) : null}
        <BriefRow label="Reputacija">
          <strong>{Math.round(record.state.reputation)}</strong><span className="rel-dim">od 100</span>
        </BriefRow>
      </dl>
    </GamePanel>
  );
}

export default RelationsBrief;
