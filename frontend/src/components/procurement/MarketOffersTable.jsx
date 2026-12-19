import {
  PHASE_LABELS, POSITION_LABELS, categoryLabel, formatInteger, formatLeadTime, formatMoney, formatSignedPercent, formatStats
} from '../../utils/procurementUi';
import { describeListing, resolveListedDate } from '../../utils/productLifecycleUi';
import { DataTable, GameButton } from '../ui';

function ListedCell({ offer, timeline }) {
  const date = resolveListedDate(offer, timeline);
  if (!date) return '-';
  return (
    <>
      <strong>{date.year}</strong>
      <span className="ui-muted procurement-subline">{String(date.month).padStart(2, '0')}/{date.year} · {describeListing(offer)}</span>
    </>
  );
}

function offerColumns({ timeline, canRequest, onRequest }) {
  return [
    {
      key: 'name', label: 'Proizvod', sortable: true,
      render: (offer) => (
        <>
          <strong>{offer.name}</strong>
          <span className="ui-muted procurement-subline">{categoryLabel(offer.category)} · porodica {offer.family}</span>
        </>
      )
    },
    { key: 'companyName', label: 'Kompanija', sortable: true },
    { key: 'listed', label: 'Na tržištu od', render: (offer) => <ListedCell offer={offer} timeline={timeline} /> },
    { key: 'stats', label: 'ATK / DEF / HP', render: formatStats },
    { key: 'position', label: 'Pozicija · faza', render: (offer) => `${POSITION_LABELS[offer.position] ?? offer.position} · ${PHASE_LABELS[offer.phase] ?? offer.phase}` },
    { key: 'stockPrice', label: 'Cijena sa stanja', align: 'right', sortable: true, render: (offer) => (offer.freeStock > 0 ? formatMoney(offer.stockPrice) : '-') },
    { key: 'price', label: 'Iz proizvodnje', align: 'right', sortable: true, render: (offer) => (offer.canProduce ? formatMoney(offer.price) : '-') },
    {
      key: 'marketAdjustment', label: 'Korekcija', align: 'right',
      render: (offer) => <span className={offer.adjustmentReason ? 'procurement-help' : ''} title={offer.adjustmentReason ?? ''}>{formatSignedPercent(offer.marketAdjustment)}</span>
    },
    {
      key: 'freeStock', label: 'Na stanju', align: 'right', sortable: true,
      render: (offer) => (
        <>
          {formatInteger(offer.freeStock)}
          {offer.negotiationHeldUnits > 0 ? <span className="ui-muted procurement-subline" title="Otvoreni pregovori se računaju kao potpisane narudžbe">u pregovorima: {formatInteger(offer.negotiationHeldUnits)}</span> : null}
        </>
      )
    },
    { key: 'leadTime', label: 'Rok', render: formatLeadTime },
    {
      key: 'action', label: 'Akcija',
      render: (offer) => (offer.unavailableReason ? <span className="ui-muted">{offer.unavailableReason}</span> : (
        <GameButton size="small" disabled={!canRequest} onClick={() => onRequest(offer)} title={canRequest ? undefined : 'Prvo izaberi državu kupca.'} aria-label={`Zatraži ponudu: ${offer.name}`}>
          Zatraži ponudu
        </GameButton>
      ))
    }
  ];
}

// Tabela ponuda: cena sa stanja i iz proizvodnje, zaliha, rok i razlog korekcije cene (REQ-SW-160).
function MarketOffersTable({ offers, timeline, canRequest, onRequest }) {
  return (
    <DataTable label="Ponude naoruzanja" className="procurement-offers-table" columns={offerColumns({ timeline, canRequest, onRequest })} rows={offers}
      rowClassName={(offer) => (offer.unavailableReason ? 'procurement-row-muted' : undefined)} emptyTitle="Nema ponuda za izabrane filtere" />
  );
}

export default MarketOffersTable;
