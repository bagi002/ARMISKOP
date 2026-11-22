import { NEGOTIATION_STATUS_LABELS, categoryLabel, formatInteger, formatTurn } from '../../utils/procurementUi';
import { DataTable, GameButton } from '../ui';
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
    { key: 'quantity', label: 'Kolicina', align: 'right', sortable: true, render: (negotiation) => formatInteger(negotiation.quantity) },
    { key: 'round', label: 'Krug', align: 'right' },
    { key: 'createdTurn', label: 'Nastao', sortable: true, render: (negotiation) => formatTurn(negotiation.createdTurn, timeline) },
    {
      key: 'status', label: 'Status', sortable: true,
      render: (negotiation) => <StatusChip status={negotiation.status} label={NEGOTIATION_STATUS_LABELS[negotiation.status]} />
    },
    {
      key: 'action', label: '',
      render: (negotiation) => (onOpen ? (
        <GameButton size="small" variant="ghost" onClick={() => onOpen(negotiation)}>
          {negotiation.status === 'offered' ? 'Pregovaraj' : 'Pogledaj'}
        </GameButton>
      ) : <span className="ui-muted procurement-clamp" title={negotiation.message}>{negotiation.message}</span>)
    }
  ];
}

// Kartica „Pregovori“: otvorene i zatvorene ponude kompanija, ukljucujuci proaktivne (REQ-SW-162, REQ-SW-168).
function MarketNegotiationsTab({ negotiations, timeline, onOpen = null, emptyText = 'Nema pregovora za izabranog kupca.' }) {
  return (
    <DataTable label="Pregovori" columns={negotiationColumns(timeline, onOpen)} rows={negotiations} emptyTitle="Nema pregovora" emptyMessage={emptyText} />
  );
}

export default MarketNegotiationsTab;
