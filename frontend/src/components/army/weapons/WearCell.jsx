import { describeWear, formatWearShare } from '../../../utils/armyWearUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';

// Pohabano i zastarjelo jedne kategorije u tabeli Naoružanja (REQ-SW-1503). Klik pokazuje samo tu opremu, a drugi klik vraća spisak.
function WearCell({ row, isActive, onToggle }) {
  if (!row?.renewal) return <td className="is-wear">—</td>;
  return (
    <td className="is-wear">
      <button type="button" aria-pressed={isActive} title={`${describeWear(row)}. Klik pokazuje samo tu opremu.`} onClick={onToggle}>
        <span><b>{formatWearShare(row.renewalShare)}</b> {formatRoundedNumber(row.renewal)} kom</span>
        {row.deadEnd > 0 ? <small className="is-short">{formatRoundedNumber(row.deadEnd)} za zamjenu</small> : null}
      </button>
    </td>
  );
}

export default WearCell;
