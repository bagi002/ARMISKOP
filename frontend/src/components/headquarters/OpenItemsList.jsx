import { Link } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { buildOpenItems } from '../../utils/headquartersUi';
import { requestOpenDispatch } from '../../utils/dispatchUi';
import { describeParentConfederationSpend } from '../../utils/stateLastTurnSpendUi';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { requestOpenInboundMail } from '../../utils/inboundMailUi';
import { Chip, EmptyState, ErrorState, GameButton, LoadingState } from '../ui';

function OpenItem({ item, onAction }) {
  const content = (
    <>
      <span className="hq-open-count">{item.count}</span>
      <span className="hq-open-label">{item.label}</span>
      <span className="hq-open-arrow" aria-hidden="true">›</span>
    </>
  );
  const className = 'hq-open-item has-items';
  if (item.to) return <Link className={className} to={item.to}>{content}</Link>;
  return <button type="button" className={className} onClick={() => onAction(item.action)}>{content}</button>;
}

// Otvorene stavke igraca i aktivni ratovi (REQ-SW-584, REQ-SW-601): dijele ih Srediste i ekran "Moja drzava".
// Prikazuju se samo stavke sa brojem > 0 (nula "Odluke na cekanju" je zbunjivala).
// Obavjestenje o potrosnji roditeljske KF (REQ-SW-656) vodi na Tok novca KF.
function OpenItemsList({ summary, isLoading, error, onRetry, simulationId }) {
  const multiplayer = useMultiplayer();
  if (isLoading) return <LoadingState message="Učitavanje otvorenih stavki…" />;
  if (error || !summary) {
    return <ErrorState title="Otvorene stavke nisu dostupne" message={error}
      action={<GameButton size="small" onClick={onRetry}>Ponovi učitavanje</GameButton>} />;
  }

  const items = buildOpenItems(summary, simulationId).filter((item) => item.count > 0);
  const parentConfederations = summary?.parentConfederations ?? [];
  const onAction = (action) => {
    if (action === 'dispatch') requestOpenDispatch();
    if (action === 'inbox') multiplayer.setInboxOpen?.(true);
    if (action === 'inbound-mail') requestOpenInboundMail();
  };
  return (
    <>
      <div className="hq-open-items">
        {items.length
          ? items.map((item) => <OpenItem key={item.key} item={item} onAction={onAction} />)
          : <EmptyState title="Ništa ne čeka" message="Nema odluka, predloga ni ponuda za tebe." />}
      </div>
      {parentConfederations.length ? (
        <div className="hq-kf-spend">
          <span className="ui-eyebrow">Moja konfederacija</span>
          {parentConfederations.map((notice) => (
            <Link
              key={notice.id}
              to={`/simulations/${simulationId}/states/${notice.id}?tab=economy&view=flow`}
              className="hq-kf-spend-link"
              title={describeParentConfederationSpend(notice)}
            >
              <Chip tone="gold">KF</Chip>
              <span className="hq-kf-spend-text">
                <strong>{notice.name}</strong>
                <small>
                  {Number(notice.turnNumber) < 0
                    ? 'jos nema zatvorenog poteza'
                    : `potez ${notice.turnNumber}: ${formatRoundedCurrency(notice.total)}`}
                </small>
              </span>
              <span className="hq-open-arrow" aria-hidden="true">›</span>
            </Link>
          ))}
        </div>
      ) : null}
      {summary?.wars?.length ? (
        <div className="hq-wars">
          <span className="ui-eyebrow">Aktivni ratovi</span>
          {summary.wars.map((war) => (
            <Link key={war.id} to={`/simulations/${simulationId}/wars/${war.id}`} className="hq-war-link">
              <Chip tone="red">Rat</Chip> {war.name}
            </Link>
          ))}
        </div>
      ) : null}
    </>
  );
}

export default OpenItemsList;
