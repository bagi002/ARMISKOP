import { useState } from 'react';
import { formatEur } from '../../utils/cityEconomyUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatUpkeepRateLabel } from '../../utils/armyReadinessUi';
import { resolveReadinessMix } from '../../utils/stateArmyUpkeepUi';
import DashCard from './DashCard';
import { DataTable, EmptyState, GameButton } from '../ui';

const COLLAPSED_ROWS = 10;
const upkeepColumns = [
  { key: 'name', label: 'Naoružanje', render: (weapon) => <strong>{weapon.name}</strong> },
  { key: 'categoryLabel', label: 'Kategorija' },
  { key: 'quantity', label: 'Količina', render: (weapon) => formatRoundedNumber(weapon.quantity) },
  { key: 'readiness', label: 'Spremnost', render: (weapon) => <small>{resolveReadinessMix(weapon.readiness)}</small> },
  { key: 'unitPrice', label: 'Cijena po komadu', render: (weapon) => formatEur(weapon.unitPrice) },
  { key: 'upkeepPerUnit', label: 'Održavanje po komadu', render: (weapon) => formatEur(weapon.upkeepPerUnit) },
  { key: 'upkeep', label: 'Održavanje po potezu', render: (weapon) => <strong>{formatEur(weapon.upkeep)}</strong> }
];
const BUCKETS = [
  { key: 'active', label: 'Aktivno' },
  { key: 'reserve', label: 'Rezerva' },
  { key: 'formation', label: 'Rezervni sastav' },
  { key: 'transit', label: 'U prelazu' }
];

// Koliko kosta odrzavanje naoruzanja po potezu: po spremnosti, kategoriji i tipu naoruzanja (REQ-SW-269).
function StateArmyUpkeepCard({ upkeep }) {
  const [category, setCategory] = useState('');
  const [showAll, setShowAll] = useState(false);
  if (!upkeep || upkeep.weapons.length === 0) {
    return (
      <DashCard title="Održavanje naoružanja" className="state-upkeep-card">
        <EmptyState title="Nema naoružanja" message="Država nema naoružanja u vojskama." />
      </DashCard>
    );
  }
  const { summary, categories, weapons, armies } = upkeep;
  const filtered = category ? weapons.filter((weapon) => weapon.category === category) : weapons;
  const rows = showAll ? filtered : filtered.slice(0, COLLAPSED_ROWS);

  return (
    <DashCard title="Održavanje naoružanja" meta={formatUpkeepRateLabel()} className="state-upkeep-card">
      <div className="state-loan-tiles">
        <div className="state-loan-tile is-debt"><span>Ukupno po potezu</span><strong>{formatEur(summary.perTurn)}</strong></div>
        {BUCKETS.filter((bucket) => summary[bucket.key].quantity > 0).map((bucket) => (
          <div key={bucket.key} className="state-loan-tile">
            <span>{bucket.label} ({formatRoundedNumber(summary[bucket.key].quantity)} kom)</span>
            <strong>{formatEur(summary[bucket.key].upkeep)}</strong>
          </div>
        ))}
      </div>
      <div className="state-economy-toggle state-upkeep-filter" role="group" aria-label="Filter po kategoriji">
        <button type="button" className={category ? '' : 'active'} onClick={() => setCategory('')}>Sve</button>
        {categories.map((entry) => (
          <button key={entry.category} type="button" className={category === entry.category ? 'active' : ''} onClick={() => setCategory(entry.category)}>
            {entry.categoryLabel} <b>{formatEur(entry.upkeep)}</b>
          </button>
        ))}
      </div>
      <DataTable
        className="state-econ-table state-upkeep-table"
        wrapClassName="state-debt-table-wrap"
        label="Održavanje naoružanja"
        columns={upkeepColumns}
        rows={rows}
        rowKey={(weapon) => `${weapon.category}-${weapon.name}`}
        emptyTitle="Nema naoružanja"
        emptyMessage="Nijedan tip naoružanja ne odgovara izabranoj kategoriji."
      />
      {filtered.length > COLLAPSED_ROWS ? (
        <GameButton variant="ghost" className="state-upkeep-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Prikazi manje' : `Prikazi sve (${filtered.length})`}
        </GameButton>
      ) : null}
      {armies.length > 1 ? (
        <p className="ui-muted state-economy-note">
          Po vojsci: {armies.map((army) => `${army.name} ${formatEur(army.upkeep)}`).join(' | ')}
        </p>
      ) : null}
    </DashCard>
  );
}

export default StateArmyUpkeepCard;
