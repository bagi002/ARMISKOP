import { useEffect, useRef } from 'react';
import { RESERVE_TRANSIT_TURNS } from '../../../../../shared/weapons/armyReadinessPolicy.js';
import useEscapeLayer from '../../../hooks/useEscapeLayer';
import { describeGain, describeWeapon } from '../../../utils/armyWeaponBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { pickPlural } from '../../../utils/pluralUi';
import { GameButton } from '../../ui';

// Provjera zamjene prije potvrde (REQ-SW-1435): šta izlazi, šta ulazi i koliko poena jedinice dobijaju.
function WeaponSwapPlan({ plan, isSaving, onApply, onCancel }) {
  const panel = useRef(null);
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, []);
  useEscapeLayer(true, onCancel);
  return (
    <section ref={panel} className="ks-weapon-finding is-plan" tabIndex={-1} aria-labelledby="zamjena-jacim">
      <div>
        <h3 id="zamjena-jacim">Zamjena jačim naoružanjem</h3>
        <ul>
          {plan.swaps.map(({ key, quantity, from, to, gain, unitCount }) => (
            <li key={key}>
              <strong>{formatRoundedNumber(quantity)} kom</strong>
              <span>{describeWeapon(from)} → {describeWeapon(to)}</span>
              <span className="ui-muted">u {formatRoundedNumber(unitCount)} {pickPlural(unitCount, ['jedinici', 'jedinice', 'jedinica'])}</span>
              <b className="is-covered">{describeGain(gain)}</b>
            </li>
          ))}
        </ul>
        <p>Slabije ide u Rezervu, a broj komada u jedinicama ostaje isti. Novo je spremno za borbu za najviše {RESERVE_TRANSIT_TURNS.to_active} poteza.</p>
      </div>
      <footer>
        <GameButton onClick={onCancel}>Odustani</GameButton>
        <GameButton variant="primary" disabled={isSaving} onClick={onApply}>Zamijeni ({describeGain(plan.gain)})</GameButton>
      </footer>
    </section>
  );
}

export default WeaponSwapPlan;
