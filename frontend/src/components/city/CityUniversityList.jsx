import { formatEur } from '../../utils/cityEconomyUi';
import { describeGraduateRate, profileLabel } from '../../utils/educationUi';
import { DataTable } from '../ui';

const COLUMNS = [
  {
    key: 'name',
    label: 'Univerzitet',
    longText: true,
    render: (university) => (
      <span className="asset-name-cell">
        <span className={`status-dot ${university.isClosed ? 'bad' : 'good'}`} role="img" aria-label={university.isClosed ? 'Zatvoren' : 'Radi'} />
        <span><strong>{university.name}</strong><small>{university.kind === 'center' ? 'Naučni centar' : profileLabel(university.profile)}</small></span>
      </span>
    )
  },
  { key: 'level', label: 'Nivo', render: (university) => `Nv. ${university.level}` },
  {
    key: 'graduates',
    label: 'Diplomci',
    numeric: true,
    render: (item) => {
      if (item.kind === 'center') return `${item.researcherCount} / ${item.places}`;
      return item.isClosed ? 'zatvoren' : describeGraduateRate(item.expectedGraduates);
    }
  },
  {
    key: 'upkeep',
    label: 'Održavanje',
    numeric: true,
    render: (item) => {
      if (item.kind === 'center') return item.equipment > 0 ? `−${formatEur(item.equipment)}` : '—';
      return item.isClosed ? '—' : `−${formatEur(item.upkeep)}`;
    }
  }
];

function CityUniversityList({ universities, selectedId, onSelect }) {
  return (
    <DataTable
      label="Univerziteti grada"
      stickyHeader
      columns={COLUMNS}
      rows={universities}
      rowKey={(university) => String(university.id)}
      selectedKey={String(selectedId)}
      onSelect={(university) => onSelect(String(university.id))}
      emptyTitle="Grad nema univerzitet"
    />
  );
}

export default CityUniversityList;
