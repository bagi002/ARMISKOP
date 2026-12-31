import { describeGain, describeWeapon } from '../../../utils/armyWeaponBriefUi';
import { ALL_CATEGORIES } from '../../../utils/armyPageViewsUi';
import { formatWearShare } from '../../../utils/armyWearUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { armyCategoryLabels } from '../../../utils/simulationArmyDetailsUi';
import { GameButton } from '../../ui';
import ArmyShortageNote from '../node/ArmyShortageNote';
import WearCell from './WearCell';

function WeaponCell({ weapon }) {
  return <td className="is-weapon" title={weapon ? describeWeapon(weapon) : undefined}>{weapon ? <><span>{weapon.name}</span> <small>{formatWeaponStat(weapon.points)}</small></> : '—'}</td>;
}

// Zbir poena kategorije i njen udio u izabranom čvoru (REQ-SW-1507); isti račun kao „Poeni“ u zaglavlju.
function PointsCell({ points, share, hasReservePoints = false }) {
  if (!(points > 0)) return <td className="is-points">—</td>;
  return <td className="is-points"><strong>{formatRoundedNumber(points)}</strong>{share === undefined ? null : <> <small>{formatWearShare(share)}</small></>}{hasReservePoints ? <small className="is-note" title="Puna vrijednost svega naoružanja, isto kao na Pregledu. „Poeni“ u zaglavlju ne broje Rezervu, a rezervni sastav broje sa 60%.">sa Rezervom</small> : null}</td>;
}

function NextStep({ row, isSaving, onRefill, resolveOrderLink }) {
  if (row.refillable > 0) {
    return <GameButton size="small" disabled={isSaving} title="Prebaci najbolje iz Rezerve u jedinice kojima fali" aria-label={`Popuni iz Rezerve: ${row.label}, ${formatRoundedNumber(row.refillable)}`} onClick={() => onRefill(row.value)}>Popuni {formatRoundedNumber(row.refillable)}</GameButton>;
  }
  const link = row.toBuy > 0 ? resolveOrderLink?.(row.value) : null;
  if (link) return <GameButton size="small" to={link} aria-label={`Naruči ${formatRoundedNumber(row.toBuy)}: ${row.label}`}>Naruči {formatRoundedNumber(row.toBuy)}</GameButton>;
  if (row.missing > 0) return row.toBuy > 0 ? '—' : <span className="is-covered">pokriveno</span>;
  return row.maximum > 0 ? <span className="is-covered">popunjeno</span> : '—';
}

// Po kategoriji: ima i treba, poeni (REQ-SW-1507), manjak, koliko je za obnovu (REQ-SW-1503), najslabije i najjače naoružanje, šta Rezerva ima i šta slijedi (REQ-SW-1435).
// Naziv kategorije je filter za tabelu naoružanja ispod.
function WeaponCategoryTable({ brief, isReserve, isSaving, activeCategory, onSelectCategory, onRefill, onUpgrade, resolveOrderLink, renewal = null, onWornChange }) {
  const { rows, total } = brief;
  const chosen = armyCategoryLabels.find(({ label }) => label === activeCategory);
  const shown = chosen && !rows.some(({ label }) => label === activeCategory) ? [...rows, { ...chosen, count: 0, maximum: 0, missing: 0 }] : rows;
  const columns = isReserve ? [['Komada'], ['Poeni', 'is-points'], ['Za obnovu', 'is-wear'], ['Najslabije', 'is-weapon'], ['Najjače', 'is-weapon']]
    : [['Ima / treba'], ['Poeni', 'is-points'], ['Fali', 'is-short-cell'], ['Za obnovu', 'is-wear'], ['Najslabije', 'is-weapon'], ['Najjače', 'is-weapon'], ['U Rezervi'], ['Jače u Rezervi'], ['Sljedeći korak']];
  const wearByCategory = new Map(renewal?.wear.rows.map((row) => [row.value, row]));
  const wornKey = renewal?.isActive ? renewal.category?.value ?? 'all' : null;
  const pick = (key, label) => (
    <th scope="row"><button type="button" aria-pressed={activeCategory === key} title={key === ALL_CATEGORIES ? 'Pokaži sve naoružanje u tabeli ispod' : `Pokaži u tabeli ispod: ${label}`} onClick={() => onSelectCategory(key)}>{label}</button></th>
  );
  return (
    <table className={isReserve ? 'ks-weapon-categories is-reserve' : 'ks-weapon-categories'} aria-label="Naoružanje po kategoriji">
      <thead><tr><th scope="col">Kategorija</th>{columns.map(([label, className]) => <th key={label} scope="col" className={className}>{label}</th>)}</tr></thead>
      <tbody>
        {shown.map((row) => (
          <tr key={row.key} className={activeCategory === row.label ? 'is-selected' : undefined}>
            {pick(row.label, row.label)}
            <td><strong>{formatRoundedNumber(row.count)}</strong>{row.maximum > 0 ? ` / ${formatRoundedNumber(row.maximum)}` : ''}</td>
            <PointsCell points={row.points} share={row.pointsShare} />
            {isReserve ? null : <td className="is-short-cell">{row.missing > 0 || row.arriving > 0 ? <ArmyShortageNote row={row} /> : '—'}</td>}
            <WearCell row={wearByCategory.get(row.value)} isActive={wornKey === row.value} onToggle={() => onWornChange(wornKey === row.value ? false : row.value)} />
            <WeaponCell weapon={row.weakest} />
            <WeaponCell weapon={row.strongest} />
            {isReserve ? null : (
              <>
                <td>{row.inReserve > 0 ? formatRoundedNumber(row.inReserve) : '—'}</td>
                <td className="is-swap">{row.upgrade ? <GameButton size="small" disabled={isSaving} title="Vidi šta se mijenja prije potvrde" aria-label={`Zamijeni jačim: ${row.label}, ${formatRoundedNumber(row.upgrade.quantity)} kom, ${describeGain(row.upgrade.gain)}`} onClick={() => onUpgrade(row)}>Zamijeni {formatRoundedNumber(row.upgrade.quantity)} · {describeGain(row.upgrade.gain)}</GameButton> : '—'}</td>
                <td><NextStep row={row} isSaving={isSaving} onRefill={onRefill} resolveOrderLink={resolveOrderLink} /></td>
              </>
            )}
          </tr>
        ))}
        <tr className={activeCategory === ALL_CATEGORIES ? 'is-total is-selected' : 'is-total'}>
          {pick(ALL_CATEGORIES, 'Sve naoružanje')}
          <td><strong>{formatRoundedNumber(total.count)}</strong>{total.maximum > 0 ? ` / ${formatRoundedNumber(total.maximum)}` : ''}</td>
          <PointsCell points={total.points} hasReservePoints={total.hasReservePoints} />
          {isReserve ? null : <td className="is-short-cell">{total.missing > 0 ? <ArmyShortageNote row={total} /> : '—'}</td>}
          <WearCell row={renewal && { ...renewal.wear.total, label: 'Sve naoružanje' }} isActive={wornKey === 'all'} onToggle={() => onWornChange(wornKey !== 'all')} />
          <td colSpan={columns.length - (isReserve ? 3 : 4)} />
        </tr>
      </tbody>
    </table>
  );
}

export default WeaponCategoryTable;
