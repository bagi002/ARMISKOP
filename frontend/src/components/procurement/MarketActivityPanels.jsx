import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatPercent, formatTurn } from '../../utils/procurementUi';
import { DataTable, EmptyState, GamePanel } from '../ui';
import StatusChip from './StatusChip';

const ANNOUNCEMENT_LABELS = { expansion: 'Proširenje kapaciteta', family: 'Nova porodica', category: 'Ulazak u kategoriju' };

function registerColumns(timeline) {
  return [
    { key: 'turn', label: 'Potez', render: (event) => formatTurn(event.turn, timeline) },
    { key: 'companyName', label: 'Kompanija' },
    { key: 'productName', label: 'Proizvod' },
    { key: 'stateName', label: 'Kupac' },
    { key: 'quantity', label: 'Kom', align: 'right', render: (event) => formatInteger(event.quantity) },
    { key: 'value', label: 'Vrijednost', align: 'right', render: (event) => formatMoney(event.value) }
  ];
}

// Najave kompanija, pouzdanost isporuka i javni registar isporuka (REQ-SW-171).
function MarketActivityPanels({ overview }) {
  const timeline = overview.timeline;

  return (
    <div className="procurement-activity-grid">
      <GamePanel title="Najave kompanija">
        {overview.announcements.length === 0 ? <EmptyState title="Nema najava" /> : (
          <ul className="procurement-feed">
            {overview.announcements.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.companyName}</strong>: {ANNOUNCEMENT_LABELS[entry.kind] ?? entry.kind} · {categoryLabel(entry.category)}
                <span className="ui-muted"> · očekivano {formatTurn(entry.expectedTurn, timeline)}{entry.status !== 'announced' ? ' · ostvareno' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </GamePanel>

      <GamePanel title="Pouzdanost isporuka (12 poteza)">
        {overview.reliability.length === 0 ? <EmptyState title="Nema podataka o isporukama" /> : (
          <ul className="procurement-feed">
            {overview.reliability.map((entry) => (
              <li key={entry.companyId}>
                <strong>{entry.companyName}</strong>: na vrijeme {formatPercent(entry.onTimeRate, 0)}{' '}
                <StatusChip status={entry.status} label={COMPANY_STATUS_LABELS[entry.status]} />
              </li>
            ))}
          </ul>
        )}
      </GamePanel>

      <GamePanel title="Registar isporuka" className="procurement-register">
        <DataTable label="Registar isporuka" columns={registerColumns(timeline)} rows={overview.register} emptyTitle="Još nema isporuka" />
      </GamePanel>
    </div>
  );
}

export default MarketActivityPanels;
