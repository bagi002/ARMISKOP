import { useSearchParams } from 'react-router-dom';
import { updateDirectoryOrder } from '../../../utils/atlasDirectoryUi';
import { buildIndustrySignals, buildStatusFilters } from '../../../utils/companiesDeskUi';
import { categoryLabel, formatInteger, formatPercent } from '../../../utils/procurementUi';
import { Registry } from '../../komanda';
import CompanyStatusChip from '../CompanyStatusChip';

const COLUMNS = [
  { key: 'name', label: 'Kompanija', rowHeader: true, sortable: true, render: (row) => <strong>{row.name}</strong> },
  { key: 'specialty', label: 'Specijalnost', sortable: true, render: (row) => categoryLabel(row.primaryCategory) },
  { key: 'status', label: 'Status', render: (row) => <CompanyStatusChip status={row.status} /> },
  { key: 'capacity', label: 'Kapacitet', numeric: true, sortable: true, title: 'Bodovi proizvodnje po potezu', render: (row) => formatInteger(row.capacityPoints ?? 0) },
  { key: 'cash', label: 'Novac', numeric: true, sortable: true, render: (row) => formatInteger(row.cash) },
  { key: 'revenue4', label: 'Prihod', numeric: true, sortable: true, title: 'Posljednja 4 poteza', render: (row) => formatInteger(row.finance.revenue4) },
  { key: 'profit4', label: 'Dobit', numeric: true, sortable: true, title: 'Posljednja 4 poteza', render: (row) => (
    <span className={row.finance.operatingProfit4 < 0 ? 'ks-tone-bad' : undefined}>{formatInteger(row.finance.operatingProfit4)}</span>
  ) },
  { key: 'goalScore', label: 'Ciljevi', numeric: true, sortable: true, title: 'Ostvarenje ciljeva uprave', render: (row) => formatPercent(row.goalScore, 0) }
];

// Lijeva strana Kompanija (REQ-SW-1389): registar sa filterom statusa, a ispod njega signali tržišta.
function CompaniesRegistry({ industry, rows, filters, selectedId, onSelect, onFilter }) {
  const [, setParams] = useSearchParams();
  return (
    <div className="ks-company-list">
      <Registry title="Registar" label="Kompanije" columns={COLUMNS} rows={rows} selectedKey={selectedId} onSelect={(row) => onSelect(row.id)}
        search={{ value: filters.query, label: 'Pronađi kompaniju', onChange: (query) => onFilter({ query }) }}
        sort={{ ...filters.order, onChange: (key) => setParams((current) => updateDirectoryOrder(current, filters.order, key), { replace: true }) }}
        filters={{ label: 'Status kompanije', options: buildStatusFilters(industry.companies), activeKey: filters.status, onChange: (status) => onFilter({ status }) }}
        extra={<span className="ks-company-unit">Iznosi u EUR · prihod i dobit za 4 poteza</span>}
        noMatch={{ title: 'Nema rezultata', message: 'Nijedna kompanija ne odgovara filterima.' }}
        onReset={() => onFilter({ query: '', status: '' })} />
      <section className="ks-plate ks-company-signals" aria-label="Signali tržišta">
        <dl>
          {buildIndustrySignals(industry).map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>
    </div>
  );
}

export default CompaniesRegistry;
