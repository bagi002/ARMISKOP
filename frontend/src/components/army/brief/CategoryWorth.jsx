import { AIR_CATEGORIES } from '../../../../../shared/military/branchBalancePolicy.js';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { categoryTone } from '../../../utils/weaponCategoryUi';
import WeaponCategoryArt from '../../market/WeaponCategoryArt';

// Mali udio ne smije pisati 0%, jer to znači da vojska te kategorije nema.
function formatShare(share) {
  return share > 0 && share < 1 ? '<1%' : `${formatRoundedNumber(share)}%`;
}

function CategoryRow({ category, onOpenCategory }) {
  const { value, label, points, share, incomingPoints, plannedShare } = category;
  const isEmpty = points <= 0;
  return (
    <tr className={isEmpty ? 'is-empty' : undefined}>
      <th scope="row">
        <span className={`ks-army-worth-art tone-${categoryTone(value)}`}><WeaponCategoryArt category={value} className="chip" /></span>
        <button type="button" className="ks-army-link" title={`Otvori naoružanje: ${label}`} onClick={() => onOpenCategory(label)}>{label}</button>
      </th>
      <td className="is-share">
        <span className="ks-army-worth-bar" aria-hidden="true">
          <i className={AIR_CATEGORIES.includes(value) ? 'is-air' : 'is-ground'} style={{ width: `${share}%` }} />
        </span>
      </td>
      <td>{isEmpty ? '—' : formatShare(share)}</td>
      <td>
        <strong>{isEmpty ? '—' : formatRoundedNumber(points)}</strong>
        {incomingPoints > 0 ? <small title={`Poeni naručenog naoružanja koje još nije stiglo; sa njim je udio ${formatShare(plannedShare)}`}>+{formatRoundedNumber(incomingPoints)} nar.</small> : null}
      </td>
    </tr>
  );
}

// Snaga po vrsti naoružanja (REQ-SW-1462, #1081): poeni i procenat ukupnih poena, isti zbir kao odnos vidova iznad.
function CategoryWorth({ categories, onOpenCategory }) {
  if (!categories?.length) return null;
  return (
    <table className="ks-army-worth" aria-label="Snaga po naoružanju">
      <thead><tr><th scope="col">Naoružanje</th><th scope="col" colSpan={2}>Udio</th><th scope="col" title="Borbeni poeni, sa opremom u Rezervi">Poeni</th></tr></thead>
      <tbody>{categories.map((category) => <CategoryRow key={category.value} category={category} onOpenCategory={onOpenCategory} />)}</tbody>
    </table>
  );
}

export default CategoryWorth;
