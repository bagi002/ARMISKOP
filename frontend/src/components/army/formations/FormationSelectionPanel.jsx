import { resolveArmyGroupDisplayName } from '../../../utils/armyGroupNameUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { GameButton } from '../../ui';
import ArmyNodeActions from '../node/ArmyNodeActions';
import SelectionPosition from './SelectionPosition';
import SelectionStructure from './SelectionStructure';
import SelectionSupply from './SelectionSupply';

function resolveTitle(index, roots) {
  if (roots.length === 1) return resolveArmyGroupDisplayName(index.groupsById.get(roots[0]));
  const holdings = roots.filter((id) => index.groupsById.get(id).type === 'holding').length;
  const units = roots.length - holdings;
  return `Izabrano: ${[units ? `jedinica ${units}` : '', holdings ? `formacija ${holdings}` : ''].filter(Boolean).join(', ')}`;
}

// Ploča izbora (REQ-SW-1361): zbir izabranih jedinica, sve radnje jednog čvora, pa Sastav, Naoružanje i Položaj jedno uz drugo.
function FormationSelectionPanel({ formations, commandCenter, nodeActions, isSaving, onBatch, onMove, onCreateFormation, onCenter, onOpenWeapons, onOpenProcurement }) {
  const { index, selection, summary } = formations;
  const { roots } = summary;
  const isSingle = roots.length === 1 && Number(commandCenter.selectedNodeId) === roots[0];
  const key = roots.join(',');
  const hasFormation = roots.some((id) => index.groupsById.get(id).type === 'holding');
  const facts = [
    hasFormation ? { label: 'Jedinica', value: formatRoundedNumber(summary.units.length) } : null,
    { label: 'Ljudi', value: formatRoundedNumber(summary.personnel) },
    { label: 'Popuna', value: formatFillWithShortage(summary.fill, summary.missing) },
    { label: 'Poeni', value: formatWeaponStat(summary.points) },
    summary.units.length > 1 ? { label: 'Raspon', value: formatKm(summary.range) } : null
  ].filter(Boolean);
  return (
    <section className="ks-panel ks-formation-selection" aria-label="Izabrane jedinice">
      <header>
        <h2>{resolveTitle(index, roots)}</h2>
        <dl>{facts.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton>
      </header>
      {isSingle ? <ArmyNodeActions commandCenter={commandCenter} isSaving={isSaving} {...nodeActions} /> : null}
      <div className="ks-formation-columns">
        <SelectionStructure key={`sastav-${key}`} formations={formations} isSaving={isSaving} onMove={onMove} onCreateFormation={onCreateFormation} />
        <SelectionSupply formations={formations} isSaving={isSaving} isSingle={isSingle} onBatch={onBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
        <SelectionPosition key={`polozaj-${key}`} formations={formations} simulationId={commandCenter.simulationId} isSaving={isSaving} isSingle={isSingle} onBatch={onBatch} onCenter={onCenter} />
      </div>
    </section>
  );
}

export default FormationSelectionPanel;
