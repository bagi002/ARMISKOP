import { useState } from 'react';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';
import ArmyMapArea from './ArmyMapArea';
import SelectionPosition from '../formations/SelectionPosition';

// Izbor na Karti (REQ-SW-1375): kretanje i nova formacija. Prebacivanje je u spisku iznad, a naoružanje i ostale radnje u Spisku.
function ArmyMapSelection({ formations, area, simulationId, isSaving, onBatch, onCenter, onCreateFormation, onOpenList }) {
  const { index, selection, summary } = formations;
  const { roots } = summary;
  const [name, setName] = useState('');
  const hasBranch = roots.some((id) => index.groupsById.get(id).branchKind);
  const create = (event) => {
    event.preventDefault();
    onCreateFormation({ name: name.trim(), removeEmptied: false });
    setName('');
  };
  return (
    <section className="ks-panel ks-army-map-selection" aria-label="Izabrane jedinice">
      <header>
        <h2>{describeSelection(index, roots)}</h2>
        <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton>
      </header>
      <p>Jedinica <strong>{formatRoundedNumber(summary.units.length)}</strong> · Ljudi <strong>{formatRoundedNumber(summary.personnel)}</strong> · Popuna <strong>{formatFillWithShortage(summary.fill, summary.missing)}</strong></p>
      {hasBranch ? null : (
        <form className="ks-formation-create" onSubmit={create}>
          <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="Naziv (prazno: automatski)" aria-label="Naziv nove formacije" />
          <GameButton size="small" type="submit" disabled={isSaving} title="Napravi formaciju i odmah prebaci izabrane jedinice u nju">Nova formacija</GameButton>
        </form>
      )}
      {area.isAvailable ? <ArmyMapArea area={area} isSaving={isSaving || formations.mapUnits.isBusy} /> : null}
      <SelectionPosition key={roots.join(',')} formations={formations} simulationId={simulationId} isSaving={isSaving} isSingle={false} onBatch={onBatch} onCenter={onCenter} />
      <GameButton size="small" variant="ghost" onClick={onOpenList}>Sastav i naoružanje u Spisku ›</GameButton>
    </section>
  );
}

export default ArmyMapSelection;
