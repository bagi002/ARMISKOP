import { useId, useState } from 'react';
import { Chip, DataTable, GameButton, GamePanel, GameTabPanels, GameTabs } from '..';

const NAMES = ['Alfa', 'Beta', 'Socijalistička Federativna Republika Jugoslavija', 'Delta', 'Ujedinjeno Kraljevstvo Velike Britanije i Sjeverne Irske',
  'Čehoslovačka', 'Šumadija', 'Žitna republika', 'Iota', 'Kapa', 'Lambda', 'Đurđevac'];
const ROWS = NAMES.map((name, index) => ({
  id: index + 1, name, budget: ((index * 733) % 2100) + 45, army: index === 3 ? null : ((index * 9173) % 48000) + 1200, ai: index % 3 === 1
}));
const number = new Intl.NumberFormat('sr-Latn');

const COLUMNS = [
  { key: 'name', label: 'Država', sortable: true, rowHeader: true, longText: true, render: (row) => <>{row.name} {row.ai ? <Chip tone="ai">AI</Chip> : null}</> },
  { key: 'budget', label: 'Budžet (mil. €)', sortable: true, numeric: true, render: (row) => number.format(row.budget) },
  { key: 'army', label: 'Vojnici', sortable: true, numeric: true, render: (row) => (row.army === null ? '—' : number.format(row.army)) }
];

const TABS = [
  { key: 'states', label: 'Države', badge: ROWS.length },
  { key: 'short', label: 'Kratka tabela' }
];
const FILTERS = [
  { key: 'all', label: 'Sve' },
  { key: 'ai', label: 'AI' },
  { key: 'none', label: 'Bez rezultata' }
];

// Pregled komponenti: tabovi sa panelima, filter i tabela (REQ-SW-571, REQ-SW-952, samo dev).
function ShowcaseData() {
  const groupId = useId();
  const [tab, setTab] = useState('states');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(1);
  const rows = ROWS.filter((row) => filter === 'all' || (filter === 'ai' && row.ai));
  const isShort = tab === 'short';
  return (
    <GamePanel eyebrow="GameTabs · GameTabPanels · DataTable" title="Podaci">
      <GameTabs tabs={TABS} activeKey={tab} onChange={setTab} label="Primjer tabova" groupId={groupId} />
      <GameTabPanels tabs={TABS} groupId={groupId} activeKey={tab}>
        {isShort ? null : <GameTabs asFilter tabs={FILTERS} activeKey={filter} onChange={setFilter} label="Filter država" />}
        <DataTable
          key={tab}
          columns={COLUMNS}
          rows={isShort ? ROWS.slice(0, 3) : rows}
          initialSort={{ key: 'budget', direction: 'desc' }}
          selectedKey={selected}
          onSelect={(row) => setSelected(row.id)}
          stickyHeader={!isShort}
          label="Države"
          emptyTitle="Nijedna država ne odgovara filteru"
          emptyMessage="Promijeni filter ili prikaži sve države."
          emptyAction={<GameButton onClick={() => setFilter('all')}>Prikaži sve</GameButton>}
        />
      </GameTabPanels>
    </GamePanel>
  );
}

export default ShowcaseData;
