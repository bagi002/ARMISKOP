import { useState } from 'react';
import { UNIT_ELITE_LEVELS, normalizeEliteLevel } from '../../../../../shared/weapons/unitElitePolicy.js';
import { GameButton } from '../../ui';
import SupplyTable from './SupplyTable';

const commonElite = (units) => {
  const levels = new Set(units.map((unit) => normalizeEliteLevel(unit.eliteLevel)));
  return levels.size === 1 ? [...levels][0] : '';
};

// Naoružanje i popuna izbora (REQ-SW-1361): ima, treba, fali i koliko od toga već leži u Rezervi, pa radnje za sve izabrane jedinice.
function SelectionSupply({ formations, isSaving, isSingle, node, onPullFromLessElite, onBatch, onOpenWeapons, onOpenProcurement }) {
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
      <h3 id="formacije-naoruzanje">Naoružanje i popuna</h3>
      <div className="ks-formation-supply-work">
        <SupplyTable rows={supply} onOpenCategory={isSingle ? (cat) => onOpenWeapons({ cat }) : null} />
        <div className="ks-formation-supply-controls">
          <div className="ks-formation-actions">
            <GameButton size="small" variant={canRefill ? 'primary' : 'secondary'} disabled={isBlocked || !canRefill} title={refillHint} onClick={() => run({ action: 'refill' })}>Popuni iz Rezerve</GameButton>
            <GameButton size="small" disabled={isBlocked} title="Zamijeni slabije naoružanje jačim iz Rezerve" onClick={() => run({ action: 'upgrade' })}>Modernizuj iz Rezerve</GameButton>
            {node && onPullFromLessElite ? <GameButton size="small" disabled={isBlocked} title="Jače naoružanje dolazi iz manje elitnih jedinica, a slabije ide njima" onClick={() => onPullFromLessElite(node)}>Uzmi od manje elitnih</GameButton> : null}
            {isSingle ? <GameButton size="small" variant="ghost" onClick={() => onOpenWeapons()}>Cijelo naoružanje ›</GameButton> : null}
            <GameButton size="small" variant={missing > 0 && !canRefill ? 'secondary' : 'ghost'} onClick={onOpenProcurement}>Nabavke ›</GameButton>
          </div>
          <div className="ks-formation-actions">
            <label>Elitnost{' '}
              <select value={commonElite(units)} disabled={isBlocked} title="Elitnija jedinica dobija jače naoružanje pri popuni" onChange={(event) => run({ action: 'elite', eliteLevel: Number(event.target.value) })}>
                {commonElite(units) === '' ? <option value="" disabled>Različit</option> : null}
                {UNIT_ELITE_LEVELS.map(({ level, label }) => <option key={level} value={level}>{label}</option>)}
              </select>
            </label>
            <label className="ks-formation-check" title="Jedinica se sama popunjava iz Rezerve na kraju poteza">
              <input type="checkbox" checked={allAuto} disabled={isBlocked} ref={(input) => { if (input) input.indeterminate = autoCount > 0 && !allAuto; }}
                onChange={() => run({ action: 'autoRefill', enabled: !allAuto })} />
              Automatska popuna{autoCount > 0 && !allAuto ? ` (${autoCount} od ${units.length})` : ''}
            </label>
          </div>
        </div>
      </div>
    </section>
  );
}

export default SelectionSupply;
