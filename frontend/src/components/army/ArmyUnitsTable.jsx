import { useMemo } from 'react';
import { DataTable } from '../ui';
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

// Jedinice po snazi: popuna, manjak, komadi i poeni sa sortiranjem (REQ-SW-1336, REQ-SW-1421); red otvara naoružanje jedinice (REQ-SW-271).
function ArmyUnitsTable({ units, onOpenUnit }) {
  const rows = useMemo(() => buildUnitRows(units), [units]);
  return (
    <DataTable stickyHeader label="Jedinice" wrapClassName="ks-army-units" columns={columns} rows={rows} initialSort={{ key: 'points', direction: 'desc' }}
      onSelect={({ id }) => onOpenUnit(id)} emptyTitle="Nema jedinica" emptyMessage="Nijedna jedinica ne odgovara filteru." />
  );
}

export default ArmyUnitsTable;
