import { useMemo, useState } from 'react';
import { sortRows } from '../utils/uiKit';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveRowActivation } from '../utils/dossierUi';
import { ARMY_TABLE_COLUMNS, initialArmiesSortConfig } from '../utils/simulationArmiesUi';
import StateOwnerChip from './StateOwnerChip';
import { DataTable } from './ui';

const count = (value) => Number(value ?? 0).toLocaleString('sr-RS');

// Lista vojski (REQ-SW-588, REQ-SW-957): DataTable sa sortiranjem; klik bira vojsku, drugi klik (ili Enter) otvara njen raspored.
// Tuđa vojska se u SP/MP samo bira, ne otvara (REQ-SW-615).
function SimulationArmiesTable({
  armies,
  canOpen,
  onArmyOpen,
  emptyTitle = 'Nema vojski',
  emptyMessage = 'U ovoj partiji još nema vojski.',
  emptyAction = null,
  selection,
  sort,
  onSortChange,
  showStatus = false
}) {
  const [localSelection, setLocalSelection] = useState(null);
  const selectedKey = selection ? selection.id : localSelection;
  const columns = useMemo(() => {
    const renderers = {
      name: (army) => <strong>{army.name}</strong>,
      stateName: (army) => (
        <span className="dossier-cell-name">
          <span className="map-legend-swatch" style={{ background: army.stateColor ?? 'var(--ui-dim)' }} />
          {army.stateName}
          <StateOwnerChip stateId={army.stateId} />
        </span>
      ),
      points: (army) => formatRoundedNumber(army.points),
      activeSoldiers: (army) => <span title="Vojnik je čovjek sa puškom">{count(army.activeSoldiers)}</span>,
      formationSoldiers: (army) => <span title="Vojnici jedinica u rezervnom sastavu">{count(army.formationSoldiers)}</span>
    };
    const base = ARMY_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] ?? ((army) => count(army[column.key])) }));
    return showStatus ? [...base.slice(0, 2), { key: 'armyStatus', label: 'Stanje' }, ...base.slice(2)] : base;
  }, [showStatus]);

  const onSelect = (army) => {
    const action = resolveRowActivation({ selectedKey, rowKey: army.id, canOpen: canOpen(army) });
    if (action === 'open') onArmyOpen(army);
    else if (selection) selection.onChange(army.id);
    else setLocalSelection(army.id);
  };

  return (
    <DataTable columns={columns} rows={onSortChange ? sortRows(armies, columns, sort) : armies} sort={sort} onSortChange={onSortChange} initialSort={initialArmiesSortConfig} selectedKey={selectedKey} onSelect={onSelect}
      stickyHeader={showStatus} rowProps={showStatus ? (row) => ({ 'data-army-row': row.id }) : undefined}
      emptyTitle={emptyTitle} emptyMessage={emptyMessage} emptyAction={emptyAction} label="Vojske" />
  );
}

export default SimulationArmiesTable;
