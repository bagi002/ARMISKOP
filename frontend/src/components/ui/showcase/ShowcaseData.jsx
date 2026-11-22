import { useState } from 'react';
import { Chip, DataTable, EmptyState, ErrorState, GamePanel, GameTabs, LoadingState } from '..';

const ROWS = [
  { id: 1, name: 'Alfa', budget: 1240, army: 48210, ai: false },
  { id: 2, name: 'Beta', budget: 860, army: 31000, ai: true },
  { id: 3, name: 'Gama', budget: 2010, army: null, ai: true },
  { id: 4, name: 'Delta', budget: 455, army: 12000, ai: false }
];

const COLUMNS = [
  { key: 'name', label: 'Drzava', sortable: true, render: (row) => <>{row.name} {row.ai ? <Chip tone="ai">AI</Chip> : null}</> },
  { key: 'budget', label: 'Budzet (mil. €)', sortable: true, align: 'right' },
  { key: 'army', label: 'Vojnici', sortable: true, align: 'right', render: (row) => row.army ?? '—' }
];

const TABS = [
  { key: 'states', label: 'Drzave', badge: ROWS.length },
  { key: 'empty', label: 'Prazno stanje' },
  { key: 'loading', label: 'Ucitavanje' },
  { key: 'error', label: 'Greska' }
];

// Pregled komponenti: tabovi, tabela, prazno / ucitavanje / greska (REQ-SW-571, REQ-SW-620, samo dev).
function ShowcaseData() {
  const [tab, setTab] = useState('states');
  const [selected, setSelected] = useState(1);
  return (
    <GamePanel eyebrow="GameTabs · DataTable · stanja" title="Podaci">
      <GameTabs tabs={TABS} activeKey={tab} onChange={setTab} label="Primjer tabova" />
      {tab === 'states' ? (
        <DataTable
          columns={COLUMNS}
          rows={ROWS}
          initialSort={{ key: 'budget', direction: 'desc' }}
          selectedKey={selected}
          onSelect={(row) => setSelected(row.id)}
          label="Drzave"
        />
      ) : null}
      {tab === 'empty' ? (
        <EmptyState title="Nema depesa" message="Kada AI drzava ili drugi igrac nesto predlozi, depesa stize ovdje." />
      ) : null}
      {tab === 'loading' ? <LoadingState message="Ucitavanje primjera..." /> : null}
      {tab === 'error' ? <ErrorState title="Neuspjeh" message="Primjer greske ucitavanja." /> : null}
    </GamePanel>
  );
}

export default ShowcaseData;
