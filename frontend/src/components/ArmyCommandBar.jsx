import { Link } from 'react-router-dom';
import ArmyDeleteAction from './ArmyDeleteAction';
import { resolveGroupTransferBlockReason } from '../utils/armyCrossTransferUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function ArmyCommandBar({
  army,
  simulationId,
  holdingCount,
  unitCount,
  defaultGroupName,
  selectedNode,
  onOpenCreateGroup,
  onOpenAddWeapon,
  onOpenGroupArmyTransfer
}) {
  const metrics = [
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(army.points ?? 0) },
    { key: 'weapons', label: 'Naoruzanje', value: formatRoundedNumber(army.totalWeaponCount ?? 0) },
    { key: 'holdings', label: 'Holdinzi', value: formatRoundedNumber(holdingCount) },
    { key: 'units', label: 'Jedinice', value: formatRoundedNumber(unitCount) },
    { key: 'default', label: 'Default grupa', value: defaultGroupName }
  ];

  const groupTransferBlockReason = resolveGroupTransferBlockReason(selectedNode, army.groups);

  return (
    <section className="panel-card armyv3-commandbar">
      <div className="armyv3-commandbar-main">
        <div className="armyv3-commandbar-identity">
          <h1>{army.name}</h1>
          <span className="state-badge confederation">Komandni centar</span>
          <span className="state-badge member">{army.stateName}</span>
        </div>

        <dl className="armyv3-commandbar-metrics">
          {metrics.map((metric) => (
            <div key={metric.key}>
              <dt>{metric.label}</dt>
              <dd>{metric.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="armyv3-commandbar-actions">
        <button type="button" className="button primary" onClick={onOpenCreateGroup}>
          Nova grupa/jedinica
        </button>
        <button type="button" className="button secondary" onClick={onOpenAddWeapon}>
          Naruci naoruzanje
        </button>
        <button
          type="button"
          className="button ghost"
          disabled={Boolean(groupTransferBlockReason)}
          title={groupTransferBlockReason || `Prebaci "${resolveArmyGroupDisplayName(selectedNode)}" sa celim podstablom u drugu vojsku`}
          onClick={() => onOpenGroupArmyTransfer(selectedNode)}
        >
          Prebaci u drugu vojsku
        </button>
        <ArmyDeleteAction army={army} simulationId={simulationId} />
        <Link to={`/simulations/${simulationId}/armies`} className="button ghost">
          Nazad na vojske
        </Link>
      </div>
    </section>
  );
}

export default ArmyCommandBar;
