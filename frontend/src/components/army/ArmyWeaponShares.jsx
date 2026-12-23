import useArmyCategorySummary from '../../hooks/useArmyCategorySummary';
import { formatRoundedNumber } from '../../utils/displayNumber';
import ArmyCategoryLedger from './ArmyCategoryLedger';

// Udjeli, broj tipova i pokriće manjka za cijelu vojsku, na zahtjev u Naoružanju (REQ-SW-1335, REQ-SW-1339, REQ-SW-1421).
function ArmyWeaponShares({ army, armyContracts, incomingByNode, isSaving, onOpenCategory, onRefill }) {
  const { categories, shortage } = useArmyCategorySummary(army, armyContracts, incomingByNode);
  const typeCount = new Set((army.weaponStacks ?? []).map((stack) => stack.name)).size;
  const unitCount = army.groups.filter((group) => group.type === 'unit' && !group.isDefault).length;
  return (
    <details className="ks-army-inventory-formation is-shares">
      <summary>Poeni, udjeli i tipovi po kategorijama ({formatRoundedNumber(typeCount)} tipova)</summary>
      <ArmyCategoryLedger categories={categories} shortage={shortage} unitCount={unitCount} isSaving={isSaving} onOpenCategory={onOpenCategory} onRefill={onRefill} />
    </details>
  );
}

export default ArmyWeaponShares;
