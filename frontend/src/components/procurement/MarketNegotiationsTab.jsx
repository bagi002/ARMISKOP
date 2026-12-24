import { useState } from 'react';
import { buildNegotiationFilterTabs, filterNegotiations } from '../../utils/marketScreenUi';
import { NEGOTIATION_STATUS_LABELS, categoryLabel, formatInteger, formatTurn } from '../../utils/procurementUi';
import { DataTable, GameButton, GameTabs } from '../ui';
import StatusChip from './StatusChip';

const ORIGIN_LABELS = { proactive: ' · ponuda kompanije', tender: ' · tender' };

function negotiationColumns(timeline, onOpen) {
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
// Na marketu (`withFilter`, REQ-SW-1050) lista ima zaglavlje i filter Otvoreni / Zatvoreni sa
// brojem, kao tenderi i ugovori. Komandni sto umjesto nje ima spisak „U toku“ (REQ-SW-1458).
function MarketNegotiationsTab({ negotiations, timeline, onOpen = null, emptyText = 'Nema pregovora za izabranog kupca.', withFilter = false }) {
  const [filter, setFilter] = useState('open');
  const rows = withFilter ? filterNegotiations(negotiations, filter) : negotiations;
  const table = (
    <DataTable label="Pregovori" columns={negotiationColumns(timeline, onOpen)} rows={rows} emptyTitle={withFilter && filter === 'closed' ? 'Nema zatvorenih pregovora' : 'Nema pregovora'}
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
