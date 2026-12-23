import { Link } from 'react-router-dom';
import { EVENT_KIND_LABELS, formatRelation, formatSigned } from '../../../utils/diplomacyUi';
import { buildPairHistory } from '../../../utils/relationsBriefUi';
import { involvesPair } from '../../../utils/relationsUi';
import RelationForecast from '../../embassy/RelationForecast';
import { Chip } from '../../ui';
import CasusBelliList from '../CasusBelliList';
import TreatyList from '../TreatyList';
import RelationMeter from './RelationMeter';

function DetailSection({ title, children }) {
  return (
    <section className="rel-detail-section">
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function PairWars({ simulationId, row, wars }) {
  const ids = new Set([...(row.warIds ?? []), ...(row.sharedWarIds ?? []), ...(row.confederationWarIds ?? [])]);
  const shared = wars.filter((war) => ids.has(war.warId));
  if (!shared.length) return null;
  return (
    <DetailSection title="Rat">
      <ul className="rel-plain">
        {shared.map((war) => (
          <li key={war.warId}>
            <Link to={`/simulations/${simulationId}/wars/${war.warId}`}>{war.name}</Link>
            <span className="rel-dim"> od poteza {war.startTurn}</span>
          </li>
        ))}
      </ul>
    </DetailSection>
  );
}

function PairHistory({ history, names }) {
  if (!history.length) return <p className="rel-dim">Još nema događaja između ove dvije države.</p>;
  return (
    <ul className="rel-history">
      {history.map((group) => (
        <li key={group.id}>
          <span className="rel-turn">P{group.fromTurn === group.toTurn ? group.toTurn : `${group.fromTurn}–${group.toTurn}`}</span>
          <span className="rel-history-text">
            <strong>{EVENT_KIND_LABELS[group.kind] ?? group.kind}{group.count > 1 ? ` ×${group.count}` : ''}</strong>
            <span className="rel-dim">
              {names.get(group.actorId) ?? ''}{group.count === 1 && group.note ? ` · ${group.note}` : ''}
            </span>
          </span>
          {group.delta ? <span className={group.delta > 0 ? 'delta-up' : 'delta-down'}>{formatSigned(group.delta)}</span> : null}
        </li>
      ))}
    </ul>
  );
}

// Izabrana drzava: razlog promjene, radnje, rat, sporazumi, povodi i istorija para (REQ-SW-680).
function RelationDetail({ simulationId, stateId, row, data, names, access, busy, onCancelAlliance, actions }) {
  const belli = (data.casusBelli ?? []).filter((entry) => involvesPair(entry.holderStateId, entry.againstStateId, stateId, row.stateId));
  const history = buildPairHistory(stateId, row.stateId, data.pairEvents ?? []);

  return (
    <aside className={`rel-detail is-${row.tone}`} aria-label={`Odnos sa državom ${row.name}`}
      style={row.color ? { '--rel-color': row.color } : undefined}>
      <header className="rel-detail-head">
        <h3><Link to={`/simulations/${simulationId}/states/${row.stateId}?tab=relations`}>{row.name}</Link></h3>
        <span className="rel-detail-value">{formatRelation(row.value)}</span>
        <Chip tone={row.tone}>{row.levelLabel}</Chip>
        {row.reputation !== null && row.reputation !== undefined ? <span className="rel-dim">reputacija {Math.round(row.reputation)}</span> : null}
      </header>
      <RelationMeter key={row.name} motionKey={`dosije:${row.name}`} value={row.value} label={`Odnos sa državom ${row.name}`} />
      <RelationForecast forecast={row.forecast} />
      {actions}
      <PairWars simulationId={simulationId} row={row} wars={[...(data.wars ?? []), ...(data.confederationWars ?? [])]} />
      <DetailSection title="Sporazumi">
        <TreatyList treaties={row.treaties} names={names} access={access} busy={busy} actingStateId={stateId}
          onCancelAlliance={onCancelAlliance} emptyText="Nema aktivnih sporazuma." />
      </DetailSection>
      {belli.length ? <DetailSection title="Povod za rat"><CasusBelliList entries={belli} names={names} /></DetailSection> : null}
      <DetailSection title="Zašto je odnos ovakav"><PairHistory history={history} names={names} /></DetailSection>
    </aside>
  );
}

export default RelationDetail;
