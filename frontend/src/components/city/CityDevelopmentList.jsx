import { formatEur } from '../../utils/cityEconomyUi';
import { resolveDevelopmentStatus } from '../../utils/cityDevelopmentUi';
import { DEVELOPMENT_PREFIX } from '../../hooks/useCityPageSelection';
import { DataTable } from '../ui';

const COLUMNS = [
  {
    key: 'name',
    label: 'Razvojna kompanija',
    longText: true,
    render: (company) => {
      const status = resolveDevelopmentStatus(company);
      return (
        <span className="asset-name-cell">
          <span className={`status-dot ${status.tone}`} title={status.label} aria-label={status.label} />
          <strong>{company.name}</strong>
        </span>
      );
    }
  },
  { key: 'level', label: 'Nivo', render: (company) => `Nv. ${company.level}` },
  { key: 'seats', label: 'Inženjeri', align: 'right', render: (company) => `${company.filledSeats} / ${company.seats}` },
  { key: 'income', label: 'Prihod / potez', align: 'right', render: (company) => formatEur(company.income) }
];

function CityDevelopmentList({ companies, selectedId, onSelect }) {
  return (
    <DataTable
      label="Razvojne kompanije grada"
      stickyHeader
      columns={COLUMNS}
      rows={companies}
      rowKey={(company) => `${DEVELOPMENT_PREFIX}${company.id}`}
      selectedKey={String(selectedId)}
      onSelect={(company) => onSelect(`${DEVELOPMENT_PREFIX}${company.id}`)}
      rowClassName={(company) => resolveDevelopmentStatus(company).tone}
    />
  );
}

export default CityDevelopmentList;
