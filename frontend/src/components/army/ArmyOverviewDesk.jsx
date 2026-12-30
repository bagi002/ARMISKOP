import { useMemo } from 'react';
import { buildShortageBrief, countWeakUnits, summarizeForce } from '../../utils/armyBriefUi';
import { buildNodeFormation } from '../../utils/armyNodeFormationUi';
import { buildWeaponWear } from '../../utils/armyWearUi';
import ForcePart from './brief/ForcePart';
import ShortagePart from './brief/ShortagePart';
import WorthPart from './brief/WorthPart';

// Pregled na Komandnom stolu (REQ-SW-1336, REQ-SW-1431): tri pitanja, svako na svojoj ploči. Koga imam, šta mi fali i koliko vrijedi i košta.
// Spisak jedinica je u Rasporedu, broj tipova i udjeli sa naručenim u Naoružanju, a ugovori u Nabavkama.
function ArmyOverviewDesk({ army, simulation, commandCenter, categories, branchBalance, shortage, onOpenView, onOpenCategory, isSaving, onRefillNode, resolveOrderLink }) {
  const { index, rootNode, stateColor } = commandCenter;
  const force = useMemo(() => summarizeForce(army.groups), [army.groups]);
  const brief = useMemo(() => buildShortageBrief(army, shortage, buildNodeFormation(index, rootNode)), [army, shortage, index, rootNode]);
  const currentYear = simulation?.currentYear ?? simulation?.startYear;
  const weakUnits = useMemo(() => countWeakUnits(army), [army]);
  const wear = useMemo(() => buildWeaponWear(army.weaponStacks, currentYear), [army.weaponStacks, currentYear]);
  return (
    <div className="ks-army-brief">
      <ForcePart force={force} stateColor={stateColor} weakUnits={weakUnits} onOpenStructure={() => onOpenView('structure')}
        onOpenWeakest={() => onOpenView('structure', { layout: 'list', sort: 'fill' })} />
      <ShortagePart brief={brief} unitCount={force.unitCount} wear={wear} isSaving={isSaving} resolveOrderLink={resolveOrderLink}
        onRefill={onRefillNode ? (category) => onRefillNode(rootNode, category) : null} onOpenCategory={onOpenCategory}
        onOpenWorn={() => onOpenView('weapons', { node: rootNode.id, worn: true })} onOpenWornCategory={(category) => onOpenView('weapons', { node: rootNode.id, worn: category })} />
      <WorthPart army={army} balance={branchBalance} categories={categories} onOpenCategory={onOpenCategory} />
    </div>
  );
}

export default ArmyOverviewDesk;
