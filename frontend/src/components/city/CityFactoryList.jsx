import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { resolveFactoryOutput, resolveFactoryStatus } from '../../utils/cityFactoryPanelUi';
import { EngineerAvatar } from '../education/EducationBadges';
import SelectableTable from './SelectableTable';

const VISIBLE_AVATARS = 4;

function EngineerStack({ engineers }) {
  if (engineers.length === 0) return <span className="muted-text">-</span>;
  return (
    <span className="factory-engineers-avatars">
      {engineers.slice(0, VISIBLE_AVATARS).map((engineer) => <EngineerAvatar key={engineer.id} engineer={engineer} size="sm" />)}
      {engineers.length > VISIBLE_AVATARS ? <span className="engineer-avatar more size-sm">+{engineers.length - VISIBLE_AVATARS}</span> : null}
    </span>
  );
}

const COLUMNS = [
  {
    key: 'name',
    label: 'Fabrika',
    render: (factory) => {
      const status = resolveFactoryStatus(factory);
      return (
        <span className="asset-name-cell">
          <span className={`status-dot ${status.tone}`} title={status.label} aria-label={status.label} />
          <strong>{factory.name}</strong>
        </span>
      );
    }
  },
  {
    key: 'level',
    label: 'Nivo',
    render: (factory) => (
      <span className="asset-level-cell">
        <span>Nv. {factory.level}</span>
        <span className="mini-track"><span style={{ width: `${Math.max(0, Math.min(100, factory.progressPercent))}%` }} /></span>
      </span>
    )
  },
  {
    key: 'workers',
    label: 'Radnici',
    className: 'numeric',
    render: (factory) => <>{formatPopulation(factory.workers)} <span className="muted-text">/ {formatPopulation(factory.capacity)}</span></>
  },
  {
    key: 'profit',
    label: 'Profit / potez',
    className: 'numeric',
    render: (factory) => {
      const output = resolveFactoryOutput(factory);
      return (
        <>
          <span className={output.isFull ? 'positive' : 'asset-profit-low'}>{formatEur(factory.profit)}</span>
          {output.isFull ? null : <small className="asset-profit-share">{Math.round(output.profitPercent)}% punog</small>}
        </>
      );
    }
  },
  { key: 'engineers', label: 'Inzenjeri', render: (factory) => <EngineerStack engineers={factory.engineers ?? []} /> }
];

function CityFactoryList({ factories, selectedId, onSelect }) {
  return (
    <SelectableTable
      ariaLabel="Fabrike grada"
      columns={COLUMNS}
      rows={factories}
      selectedId={selectedId}
      onSelect={onSelect}
      rowClassName={(factory) => resolveFactoryStatus(factory).tone}
    />
  );
}

export default CityFactoryList;
