import { countOfferedBids, describeTenderStatus } from '../../utils/marketScreenUi';
import { categoryLabel, formatInteger, formatTurn } from '../../utils/procurementUi';
import { Chip, DataTable } from '../ui';

function tenderColumns(timeline) {
  return [
    { key: 'id', label: 'Tender', rowHeader: true, sortable: true, render: (tender) => <strong>#{tender.id} · {categoryLabel(tender.category)}</strong> },
    { key: 'quantity', label: 'Količina', numeric: true, sortable: true, render: (tender) => `${formatInteger(tender.quantity)} kom` },
    { key: 'armyName', label: 'Vojska', longText: true },
    { key: 'createdTurn', label: 'Raspisan', sortable: true, render: (tender) => (timeline ? formatTurn(tender.createdTurn, timeline) : tender.createdTurn) },
    { key: 'bids', label: 'Ponude', numeric: true, sortValue: countOfferedBids, render: (tender) => formatInteger(countOfferedBids(tender)) },
    {
      key: 'status', label: 'Status', sortable: true,
      render: (tender) => {
        const status = describeTenderStatus(tender.status);
        return <Chip tone={status.tone}>{status.label}</Chip>;
      }
    }
  ];
}

// Lista tendera države (REQ-SW-1050): red se bira klikom ili Enterom, a izabrani tender je detalj ispod liste,
// isti obrazac kao ugovori na nabavkama vojske (REQ-SW-957).
function TenderList({ tenders, timeline, selectedId, onSelect, emptyTitle, emptyMessage, emptyAction }) {
  return (
    <DataTable label="Tenderi države" columns={tenderColumns(timeline)} rows={tenders} selectedKey={selectedId ?? undefined}
      onSelect={(tender) => onSelect(tender.id)} className="tender-list-table" emptyTitle={emptyTitle} emptyMessage={emptyMessage} emptyAction={emptyAction} />
  );
}

export default TenderList;
