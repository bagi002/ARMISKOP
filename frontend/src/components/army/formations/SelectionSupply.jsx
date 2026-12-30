import { useState } from 'react';
import { UNIT_ELITE_LEVELS, normalizeEliteLevel } from '../../../../../shared/weapons/unitElitePolicy.js';
import { GameButton } from '../../ui';
import ArmyUnitPersonnelEditor from '../ArmyUnitPersonnelEditor';
import SupplyTable from './SupplyTable';

const commonElite = (units) => {
  const levels = new Set(units.map((unit) => normalizeEliteLevel(unit.eliteLevel)));
  return levels.size === 1 ? [...levels][0] : '';
};

// Naoružanje i popuna izbora (REQ-SW-1361): ima, treba, fali i koliko od toga već leži u Rezervi, pa popuna, elitnost i automatska
// popuna za sve izabrane jedinice. Dugme „Popuni“ je uz Stablo i Spisak među brzim radnjama (REQ-SW-1469), pa ga ovdje nema.
// unit: jedina izabrana jedinica; njoj se ovdje mijenja i broj ljudi (REQ-SW-467, REQ-SW-1503).
function SelectionSupply({ formations, isSaving, isSingle, unit = null, hasRefill = false, onBatch, onSetPersonnel = null, onOpenWeapons, onOpenProcurement }) {
  const { summary: { roots, units, supply, missing } } = formations;
  const canRefill = supply.some((row) => row.missing > 0 && row.reserve > 0);
  const refillHint = missing === 0 ? 'Izabrane jedinice su popunjene'
    : canRefill ? 'Prebaci najbolje naoružanje iz Rezerve do pune formacije' : 'Rezerva nema vrstu naoružanja koja fali; naruči je u Nabavkama';
  const [isRunning, setIsRunning] = useState(false);
  const run = async (payload) => {
    setIsRunning(true);
    await onBatch({ ...payload, groupIds: roots });
    setIsRunning(false);
  };
  const autoCount = units.filter((unit) => unit.autoRefill).length;
  const allAuto = units.length > 0 && autoCount === units.length;
  const isBlocked = isSaving || isRunning || units.length === 0;
  return (
    <section aria-labelledby="formacije-naoruzanje">
      <header>
        <h3 id="formacije-naoruzanje">Naoružanje i popuna</h3>
        {isSingle ? <GameButton size="small" variant="ghost" onClick={() => onOpenWeapons()}>Cijelo naoružanje ›</GameButton> : null}
      </header>
      <SupplyTable rows={supply} onOpenCategory={isSingle ? (cat) => onOpenWeapons({ cat }) : null} />
      <div className="ks-task-buttons">
        {hasRefill ? <GameButton size="small" variant={canRefill ? 'primary' : 'secondary'} disabled={isBlocked || !canRefill} title={refillHint} onClick={() => run({ action: 'refill' })}>Popuni iz Rezerve</GameButton> : null}
        <label>Elitnost{' '}
          <select value={commonElite(units)} disabled={isBlocked} title="Elitnija jedinica dobija jače naoružanje pri popuni" onChange={(event) => run({ action: 'elite', eliteLevel: Number(event.target.value) })}>
            {commonElite(units) === '' ? <option value="" disabled>Različit</option> : null}
            {UNIT_ELITE_LEVELS.map(({ level, label }) => <option key={level} value={level}>{label}</option>)}
          </select>
        </label>
      </div>
      {missing > 0 && !canRefill ? <p className="ui-muted">Rezerva nema ono što ovdje fali. <button type="button" className="ks-task-link" onClick={onOpenProcurement}>Nabavke ›</button></p> : null}
      {unit && onSetPersonnel ? <ArmyUnitPersonnelEditor key={`${unit.id}-${unit.personnel}`} unit={unit} onSave={onSetPersonnel} /> : null}
      <label className="ks-formation-check" title="Jedinica se sama popunjava iz Rezerve na kraju poteza">
        <input type="checkbox" checked={allAuto} disabled={isBlocked} ref={(input) => { if (input) input.indeterminate = autoCount > 0 && !allAuto; }}
          onChange={() => run({ action: 'autoRefill', enabled: !allAuto })} />
        Automatska popuna{autoCount > 0 && !allAuto ? ` (${autoCount} od ${units.length})` : ''}
      </label>
    </section>
  );
}

export default SelectionSupply;
