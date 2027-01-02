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
        <span><strong>{university.name}</strong><small>{profileLabel(university.profile)}</small></span>
      </span>
    )
  },
  { key: 'level', label: 'Nivo', render: (university) => `Nv. ${university.level}` },
  { key: 'graduates', label: 'Diplomci', numeric: true, render: (university) => (university.isClosed ? 'zatvoren' : describeGraduateRate(university.expectedGraduates)) },
  { key: 'upkeep', label: 'Održavanje', numeric: true, render: (university) => (university.isClosed ? '—' : `−${formatEur(university.upkeep)}`) }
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
