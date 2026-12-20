import GameTabs from './GameTabs';

// Zajednički opseg registra (REQ-SW-1292): Moji/Svi ili Moje/Sve, isti izgled gdje god igrač sretne listu.
function ScopeSwitch({
  label, mineOnly, onChange, mineLabel = 'Moji', allLabel = 'Svi', mineCount, allCount
}) {
  const tabs = [
    { key: 'all', label: allLabel, badge: allCount },
    { key: 'mine', label: mineLabel, badge: mineCount }
  ];
  return (
    <GameTabs
      asFilter
      label={label}
      tabs={tabs}
      activeKey={mineOnly ? 'mine' : 'all'}
      onChange={(key) => onChange(key === 'mine')}
    />
  );
}

export default ScopeSwitch;
