import { useMemo } from 'react';
import { DataTable, GameButton, GamePanel } from '../ui';
import ArmyFillBar from './ArmyFillBar';
import { resolveFormationBadge } from '../../utils/armyFormationUi';
import { buildUnitRows } from '../../utils/armyPageViewsUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatWeaponStat } from '../../utils/procurementUi';

function UnitName({ unit }) {
  const badge = resolveFormationBadge(unit);
  return (
    <span className="ks-army-unit-name">
      <strong>{unit.displayName}</strong>
      <small>{unit.parentName || 'korijenski nivo'}{unit.isDefault ? ' · glavna rezerva' : ''}</small>
      {badge ? <span className={`army-readiness-badge ${badge.tone}`}>{badge.label}</span> : null}
    </span>
  );
}

const columns = [
  { key: 'displayName', label: 'Jedinica', rowHeader: true, sortable: true, render: (unit) => <UnitName unit={unit} /> },
  {
    key: 'fill', label: 'Popuna', sortable: true, className: 'ks-army-unit-fill',
    render: ({ fill, missing }) => (fill === null ? <span className="ks-army-none">—</span> : <ArmyFillBar ratio={fill} missing={missing} label="" />)
  },
  { key: 'missing', label: 'Fali', numeric: true, sortable: true, render: ({ missing }) => (missing > 0 ? formatRoundedNumber(missing) : <span className="ks-army-none">—</span>) },
  { key: 'weaponCount', label: 'Komada', numeric: true, sortable: true, render: ({ weaponCount }) => formatRoundedNumber(weaponCount) },
  { key: 'points', label: 'Poeni', numeric: true, sortable: true, render: ({ points }) => formatWeaponStat(points ?? 0) }
];

// Sve jedinice vojske u jednoj tabeli (REQ-SW-1336); red otvara naoružanje jedinice (REQ-SW-271).
function ArmyUnitsTable({ units, onOpenUnit, onOpenStructure }) {
  const rows = useMemo(() => buildUnitRows(units), [units]);
  return (
    <GamePanel className="ks-army-units" aria-label="Jedinice">
      <header className="army-card-head">
        <h2>Jedinice</h2>
        <span className="ui-muted">{formatRoundedNumber(units.length)} ukupno</span>
        <div className="army-card-head-action"><GameButton size="small" variant="ghost" onClick={onOpenStructure}>Raspored →</GameButton></div>
      </header>
      <DataTable stickyHeader label="Jedinice" columns={columns} rows={rows} initialSort={{ key: 'points', direction: 'desc' }}
        onSelect={({ id }) => onOpenUnit(id)} emptyTitle="Vojska još nema jedinica" emptyMessage="Novu jedinicu praviš na kartici Raspored." />
    </GamePanel>
  );
}

export default ArmyUnitsTable;
