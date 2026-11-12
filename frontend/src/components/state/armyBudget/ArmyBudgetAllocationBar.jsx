import { UNASSIGNED_COLOR, resolveArmyColor } from '../../../utils/armyBudgetUi';

// Raspodjela priliva kase Vojska: boja po vojsci, sivo je nerasporedjeni dio ministarstva.
function ArmyBudgetAllocationBar({ armies, draft, total }) {
  const scale = Math.max(100, total);
  const unassigned = Math.max(0, 100 - total);
  const segments = [
    ...armies.map((army, index) => ({ key: army.armyId, label: army.name, value: Number(draft[army.armyId]) || 0, color: resolveArmyColor(index) })),
    { key: 'unassigned', label: 'Nerasporedjeno', value: unassigned, color: UNASSIGNED_COLOR }
  ];
  return (
    <div className="budget-allocation">
      <div className="budget-allocation-bar" role="img" aria-label={`Raspodjela priliva vojskama, zbir ${total}%`}>
        {segments.filter((segment) => segment.value > 0).map((segment) => (
          <span key={segment.key} style={{ width: `${(segment.value / scale) * 100}%`, background: segment.color }} title={`${segment.label}: ${segment.value}%`}>
            {segment.value >= 7 ? `${segment.value}%` : ''}
          </span>
        ))}
      </div>
      <ul className="budget-allocation-legend">
        {segments.map((segment) => (
          <li key={segment.key} style={{ '--pot-color': segment.color }}><i aria-hidden="true" />{segment.label} <b>{segment.value}%</b></li>
        ))}
      </ul>
    </div>
  );
}

export default ArmyBudgetAllocationBar;
