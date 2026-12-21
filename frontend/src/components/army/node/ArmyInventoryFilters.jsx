import { GameButton } from '../../ui';
import ArmyShortageNote from './ArmyShortageNote';
import { addShortageCover } from '../../../utils/armyUnitShortageUi';
import { buildNodeCategoryTiles } from '../../../utils/armyNodeFormationUi';
import { ALL_CATEGORIES } from '../../../utils/armyPageViewsUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';

function ArmyInventoryFilters({ node, formation, groups, incomingByNode, activeCategory, onSelectCategory }) {
  const categories = addShortageCover(buildNodeCategoryTiles(node, formation), { node, groups, incomingByNode });
  const filters = [{ key: ALL_CATEGORIES, label: 'Sve', count: node.totalWeaponCount ?? 0 }, ...categories];
  const emptySelection = armyCategoryLabels.find(({ label }) => label === activeCategory);
  if (emptySelection && !categories.some(({ label }) => label === activeCategory)) filters.push({ ...emptySelection, count: 0 });
  return (
    <div className="ks-army-inventory-filters" role="group" aria-label="Kategorije naoružanja">
      {filters.map((row) => {
        const { key, label, count, maximum } = row;
        const selected = activeCategory === (key === ALL_CATEGORIES ? key : label);
        return (
          <GameButton key={key} size="small" variant={selected ? 'secondary' : 'ghost'} aria-pressed={selected}
            onClick={() => onSelectCategory(key === ALL_CATEGORIES ? key : label)}>
            <span>{label} <strong>{formatRoundedNumber(count)}{maximum > 0 ? ` / ${formatRoundedNumber(maximum)}` : ''}</strong></span>
            <ArmyShortageNote row={row} />
          </GameButton>
        );
      })}
    </div>
  );
}

export default ArmyInventoryFilters;
