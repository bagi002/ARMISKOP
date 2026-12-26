import { formatInteger, formatMoney, formatWeaponStat } from '../../utils/procurementUi';
import { describeOverLimit } from '../../utils/tenderLimitsUi';
import { DataTable, GameButton } from '../ui';
import StatusChip from './StatusChip';

// Ponude kompanija na tenderu, rangirane po ocjeni; odbijene ponude sa razlogom (REQ-SW-288, REQ-SW-292).
const BID_KIND_LABELS = { product: 'Iz proizvodnje', development: 'Razvoj i proizvodnja', special: 'Poseban model' };
const BID_STATUS_LABELS = { offered: 'Ponuda', won: 'Izabrana', lost: 'Nije izabrana', declined: 'Bez ponude', cancelled: 'Otkazano', expired: 'Isteklo' };

function formatStats(bid) {
  if (bid.attack === null) return '-';
  const points = bid.points === null || bid.points === undefined ? '' : ` · ${formatWeaponStat(bid.points)} p/kom`;
  return `${formatWeaponStat(bid.attack)} / ${formatWeaponStat(bid.defense)} / ${formatWeaponStat(bid.health)}${points}`;
}

function formatDelivery(bid, fromTurn) {
  if (bid.firstDeliveryTurn === null) return '-';
  const first = Math.max(0, bid.firstDeliveryTurn - fromTurn);
  const last = Math.max(0, bid.lastDeliveryTurn - fromTurn);
  if (last === 0) return 'odmah';
  return first === last ? `za ${last} poteza` : `za ${first}-${last} poteza`;
}

// Varijanta kao kod direktne ponude (REQ-SW-300); manja kolicina od trazene je istaknuta.
function VariantLine({ bid, tender }) {
  const label = bid.details?.variantLabel;
  const partial = bid.quantity < tender.quantity;
  if (!label && !partial) return null;
  return (
    <span className="ui-muted procurement-subline">
      {label ? `Varijanta: ${label}` : ''}{label && partial ? ' · ' : ''}
      {partial ? <strong>{formatInteger(bid.quantity)} od {formatInteger(tender.quantity)} kom</strong> : ''}
    </span>
  );
}

// Model preko granice kategorije (REQ-SW-1484): igrač vidi zašto je ponuda skuplja.
function OverLimitLine({ bid }) {
  const text = describeOverLimit(bid.details);
  return text ? <span className="procurement-subline tender-over-limit">{text}</span> : null;
}

function bidColumns({ tender, busyKey, onAward }) {
  return [
    { key: 'companyName', label: 'Kompanija', render: (bid) => <strong>{bid.companyName}</strong> },
    { key: 'kind', label: 'Vrsta', render: (bid) => BID_KIND_LABELS[bid.details?.mode] ?? BID_KIND_LABELS[bid.kind] ?? bid.kind },
    {
      key: 'productName', label: 'Model',
      render: (bid) => <>{bid.productName ?? <span className="ui-muted">novi model</span>}<VariantLine bid={bid} tender={tender} /><OverLimitLine bid={bid} /></>
    },
    { key: 'stats', label: 'N/O/Z · poeni', title: 'Napad / odbrana / zdravlje i borbeni poeni po komadu', render: formatStats },
    {
      key: 'price', label: 'Cijena i avans', className: 'tender-bid-price',
      render: (bid) => (
        <>
          <span>Po komadu: <strong>{formatMoney(bid.unitPrice)}</strong></span>
          <span>Ukupno: <strong>{formatMoney(bid.totalValue)}</strong></span>
          <span>Avans: <strong>{formatMoney(bid.advanceAmount)}</strong> ({Math.round(bid.advanceShare * 100)}%)</span>
        </>
      )
    },
    { key: 'delivery', label: 'Isporuka', render: (bid) => formatDelivery(bid, tender.createdTurn) },
    { key: 'score', label: 'Ocjena', numeric: true, sortable: true, render: (bid) => (bid.score === null ? '-' : bid.score.toFixed(2)) },
    {
      key: 'action', label: '',
      render: (bid) => (tender.status === 'open' && bid.status === 'offered' ? (
        <GameButton variant="primary" size="small" busy={busyKey === `award:${bid.id}`} busyLabel="Potpisivanje…"
          disabled={Boolean(busyKey) && busyKey !== `award:${bid.id}`} aria-label={`Izaberi ponudu: ${bid.companyName}`} onClick={() => onAward(tender.id, bid.id)}>
          Izaberi
        </GameButton>
      ) : <StatusChip status={bid.status} label={BID_STATUS_LABELS[bid.status]} />)
    }
  ];
}

function TenderBidTable({ tender, busyKey, onAward }) {
  const offered = tender.bids.filter((bid) => bid.status !== 'declined');
  const declined = tender.bids.filter((bid) => bid.status === 'declined');

  return (
    <div className="tender-bids">
      <DataTable label={`Ponude na tenderu ${tender.id}`} columns={bidColumns({ tender, busyKey, onAward })} rows={offered}
        rowClassName={(bid) => (bid.status === 'won' ? 'tender-bid-won' : undefined)} emptyTitle="Nijedna kompanija nije dala ponudu" />
      {declined.length > 0 ? (
        <details className="tender-declined">
          <summary>Bez ponude ({declined.length})</summary>
          <ul>
            {declined.map((bid) => <li key={bid.id}><strong>{bid.companyName}</strong>: {bid.reason}</li>)}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

export default TenderBidTable;
