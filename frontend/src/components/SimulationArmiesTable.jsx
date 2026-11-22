import { useMemo, useState } from 'react';
import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveRowActivation } from '../utils/dossierUi';
import { ARMY_TABLE_COLUMNS, initialArmiesSortConfig } from '../utils/simulationArmiesUi';
import StateOwnerChip from './StateOwnerChip';
import { DataTable } from './ui';

const count = (value) => Number(value ?? 0).toLocaleString('sr-RS');

// Lista vojski (REQ-SW-588): DataTable sa sortiranjem; klik bira vojsku, drugi klik (ili Enter) otvara njenu strukturu.
function SimulationArmiesTable({
  armies,
  canOpen,
  onArmyOpen,
  emptyTitle = 'Nema vojski',
  emptyMessage = 'U ovoj partiji jos nema vojski.'
}) {
  const [selectedKey, setSelectedKey] = useState(null);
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
      activeSoldiers: (army) => <span title="Vojnik je covjek sa puskom">{count(army.activeSoldiers)}</span>,
      formationSoldiers: (army) => <span title="Vojnici jedinica u rezervnom sastavu">{count(army.formationSoldiers)}</span>
    };
    return ARMY_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] ?? ((army) => count(army[column.key])) }));
  }, []);

  const onSelect = (army) => {
    const action = resolveRowActivation({ selectedKey, rowKey: army.id, canOpen: canOpen(army) });
    if (action === 'open') onArmyOpen(army);
    else setSelectedKey(army.id);
  };

  return (
    <DataTable columns={columns} rows={armies} initialSort={initialArmiesSortConfig} selectedKey={selectedKey} onSelect={onSelect}
      emptyTitle={emptyTitle} emptyMessage={emptyMessage} label="Vojske" />
  );
}

export default SimulationArmiesTable;
