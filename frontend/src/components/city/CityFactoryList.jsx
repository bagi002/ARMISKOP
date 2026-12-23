import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { resolveFactoryOutput, resolveFactoryStatus } from '../../utils/cityFactoryPanelUi';
import { EngineerAvatar } from '../education/EducationBadges';
import { DataTable, FillBar } from '../ui';

const VISIBLE_AVATARS = 4;

function EngineerStack({ engineers }) {
  if (engineers.length === 0) return <span className="ui-muted">-</span>;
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
    longText: true,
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
        <FillBar motionKey={`fabrika:${factory.id}`} className="mini-track" ratio={factory.progressPercent / 100} label={`Napredak nivoa ${factory.name}`} />
      </span>
    )
  },
  {
    key: 'workers',
    label: 'Radnici',
    align: 'right',
    render: (factory) => <>{formatPopulation(factory.workers)} <span className="ui-muted">/ {formatPopulation(factory.capacity)}</span></>
  },
  {
    key: 'profit',
    label: 'Profit / potez',
    align: 'right',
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
  { key: 'engineers', label: 'Inženjeri', render: (factory) => <EngineerStack engineers={factory.engineers ?? []} /> }
];

function CityFactoryList({ factories, selectedId, onSelect, desk = false }) {
  return (
    <DataTable
      label="Fabrike grada"
      stickyHeader={desk}
      columns={COLUMNS}
      rows={factories}
      rowKey={(factory) => String(factory.id)}
      selectedKey={String(selectedId)}
      onSelect={(factory) => onSelect(String(factory.id))}
      rowClassName={(factory) => resolveFactoryStatus(factory).tone}
      emptyTitle="Nema fabrika"
      emptyMessage="U gradu još nema fabrika, pa su svi stanovnici nezaposleni."
    />
  );
}

export default CityFactoryList;
