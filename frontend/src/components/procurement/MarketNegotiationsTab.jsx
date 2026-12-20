import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { buildNegotiationFilterTabs, filterNegotiations } from '../../utils/marketScreenUi';
import { NEGOTIATION_STATUS_LABELS, categoryLabel, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { DataTable, GameButton, GameTabs } from '../ui';
import StatusChip from './StatusChip';

const ORIGIN_LABELS = { proactive: ' · ponuda kompanije', tender: ' · tender' };

function negotiationColumns(timeline, onOpen, desk) {
  return [
    { key: 'id', label: '#', sortable: true },
    {
      key: 'productName', label: 'Proizvod', sortable: true,
      render: (negotiation) => (
        <>
          <strong>{negotiation.productName}</strong>
          <span className="ui-muted procurement-subline">{categoryLabel(negotiation.category)}{ORIGIN_LABELS[negotiation.origin] ?? ''}</span>
        </>
      )
    },
    { key: 'companyName', label: 'Kompanija', sortable: true },
    { key: 'stateName', label: 'Kupac', sortable: true },
    { key: 'quantity', label: 'Količina', align: 'right', sortable: true, render: (negotiation) => formatInteger(negotiation.quantity) },
    { key: 'round', label: 'Krug', align: 'right' },
    ...(desk ? [
      { key: 'expiresTurn', label: 'Važi do', render: (offer) => offer.status === 'offered' ? formatTurn(offer.expiresTurn, timeline) : '—' },
      { key: 'totalValue', label: 'Vrijednost od', numeric: true, render: (offer) => {
        const amounts = (offer.variants ?? []).map(({ totalValue }) => Number(totalValue)).filter(Number.isFinite);
        return amounts.length ? formatMoney(Math.min(...amounts)) : '—';
      } }
    ] : []),
    { key: 'createdTurn', label: 'Nastao', sortable: true, render: (negotiation) => formatTurn(negotiation.createdTurn, timeline) },
    {
      key: 'status', label: 'Status', sortable: true,
      render: (negotiation) => <StatusChip status={negotiation.status} label={NEGOTIATION_STATUS_LABELS[negotiation.status]} />
    },
    {
      key: 'action', label: '',
      render: (negotiation) => (onOpen ? (
        <GameButton size="small" variant={negotiation.status === 'offered' ? 'primary' : 'ghost'} onClick={() => onOpen(negotiation)}
          aria-label={`${negotiation.status === 'offered' ? 'Pregovaraj' : 'Pogledaj'}: ${negotiation.productName}, ${negotiation.companyName}`}>
          {negotiation.status === 'offered' ? 'Pregovaraj' : 'Pogledaj'}
        </GameButton>
      ) : <span className="ui-muted procurement-clamp" title={negotiation.message}>{negotiation.message}</span>)
    }
  ];
}

// Kartica „Pregovori“: otvorene i zatvorene ponude kompanija, ukljucujuci proaktivne (REQ-SW-162, REQ-SW-168).
// Na marketu (`withFilter`, REQ-SW-1050) lista ima zaglavlje i filter Otvoreni / Zatvoreni sa brojem, kao tenderi i ugovori.
function MarketNegotiationsTab({ negotiations, timeline, onOpen = null, emptyText = 'Nema pregovora za izabranog kupca.', withFilter = false, desk = false }) {
  const [params, setParams] = useSearchParams();
  const [localFilter, setLocalFilter] = useState('open');
  const filter = desk ? (params.get('negotiationScope') === 'closed' ? 'closed' : 'open') : localFilter;
  const setFilter = (value) => {
    if (!desk) return setLocalFilter(value);
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('negotiationScope', value);
      return next;
    }, { replace: true });
  };
  const rows = withFilter ? filterNegotiations(negotiations, filter) : negotiations;
  const table = (
    <DataTable label="Pregovori" columns={negotiationColumns(timeline, onOpen, desk)} rows={rows} emptyTitle={withFilter && filter === 'closed' ? 'Nema zatvorenih pregovora' : 'Nema pregovora'}
      emptyMessage={withFilter && filter === 'open' ? 'Ponudu otvaraš dugmetom „Naruči“ na kartici Ponude.' : emptyText} />
  );
  if (!withFilter) return table;
  return (
    <section className="market-list" aria-labelledby="market-negotiations-title">
      <div className="market-list-head">
        <div className="market-list-title">
          <h2 id="market-negotiations-title" className="ui-title">Pregovori</h2>
          <p className="ui-muted">Kompanija odgovara ponudom sa varijantama. Otvori pregovor da potpišeš varijantu, pošalješ kontraponudu ili odustaneš.</p>
        </div>
        <GameTabs asFilter label="Prikaz pregovora" tabs={buildNegotiationFilterTabs(negotiations)} activeKey={filter} onChange={setFilter} />
      </div>
      {table}
    </section>
  );
}

export default MarketNegotiationsTab;
