import { useMemo } from 'react';
import { describeCategoryCount } from '../../../../../shared/military/armyShortagePolicy.js';
import { buildSupplyBrief } from '../../../utils/armyBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, GamePanel } from '../../ui';

const REFILL_HINT = 'Prebaci najbolje naoružanje iz Rezerve u sve jedinice do formacijske tablice';

function describeCover({ missing, fromReserve, arriving, unitCount }) {
  return `Po formaciji fali ${formatRoundedNumber(missing)} kom${unitCount ? ` (jedinica sa manjkom: ${formatRoundedNumber(unitCount)})` : ''}. Rezerva pokriva ${formatRoundedNumber(fromReserve)}, naručeno je ${formatRoundedNumber(arriving)}.`;
}

function RowAction({ row, isFirst, isSaving, orderLink, onRefill, onOpenCategory }) {
  const variant = isFirst ? 'primary' : 'secondary';
  if (row.action === 'order') {
    return orderLink
      ? <GameButton size="small" variant={variant} to={orderLink}>Naruči {describeCategoryCount(row.value, row.toBuy, row.label)}</GameButton>
      : <GameButton size="small" variant={variant} onClick={() => onOpenCategory(row.label)}>Otvori {row.label}</GameButton>;
  }
  if (row.action === 'refill' && onRefill) return <GameButton size="small" variant={variant} disabled={isSaving} title={REFILL_HINT} onClick={onRefill}>Popuni iz Rezerve</GameButton>;
  return <span className="ui-muted">{row.action === 'refill' ? 'ima u Rezervi' : 'već naručeno'}</span>;
}

// „Šta mi fali“ (REQ-SW-1421): ima, treba i stvarno fali po kategoriji, sa jednom radnjom. Popunjene kategorije su u jednom redu.
function BriefShortage({ army, shortage, isSaving, resolveOrderLink, onRefill, onOpenCategory }) {
  const brief = useMemo(() => buildSupplyBrief(army.groups, shortage), [army.groups, shortage]);
  const { short, full } = brief;
  const finding = short.length === 0 ? '' : brief.toBuy > 0 ? `Stvarno fali ${formatRoundedNumber(brief.toBuy)} kom` : 'Manjak pokrivaju Rezerva i narudžbe';
  const name = (row) => <button type="button" className="ks-brief-category" title={`Otvori naoružanje: ${row.label}`} onClick={() => onOpenCategory(row.label)}>{row.label}</button>;
  return (
    <GamePanel className="ks-brief-panel ks-brief-shortage" aria-labelledby="pregled-manjak">
      <header className="army-card-head">
        <h2 id="pregled-manjak">Šta mi fali</h2>
        {finding ? <span className={`ks-army-finding${brief.toBuy > 0 ? ' is-short' : ''}`}>{finding}</span> : null}
        {brief.needsHeadRefill && onRefill ? (
          <div className="army-card-head-action">
            <GameButton size="small" disabled={isSaving} title={REFILL_HINT} onClick={onRefill}>Popuni iz Rezerve ({formatRoundedNumber(brief.fromReserve)})</GameButton>
          </div>
        ) : null}
      </header>
      {short.length ? (
        <table className="ks-brief-table" aria-label="Manjak po kategorijama">
          <thead><tr>
            <th scope="col">Kategorija</th><th scope="col" title="Komada u jedinicama">Ima</th><th scope="col" title="Komada po formacijskoj tablici">Treba</th>
            <th scope="col" title="Manjak poslije Rezerve i naručenog">Stvarno fali</th><th scope="col"><span className="visually-hidden">Radnja</span></th>
          </tr></thead>
          <tbody>
            {short.map((row, index) => (
              <tr key={row.value} title={describeCover(row)}>
                <th scope="row">{name(row)}</th>
                <td>{formatRoundedNumber(row.current)}</td>
                <td>{formatRoundedNumber(row.maximum)}</td>
                <td className="ks-brief-count">{row.toBuy > 0 ? <strong className="is-short">{formatRoundedNumber(row.toBuy)}</strong> : <span className="is-covered">pokriveno</span>}</td>
                <td className="ks-brief-action">
                  <RowAction row={row} isFirst={index === 0} isSaving={isSaving} orderLink={resolveOrderLink?.(row.value)} onRefill={onRefill} onOpenCategory={onOpenCategory} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="ks-army-calm">{full.length ? 'Sve jedinice su popunjene.' : 'Nema jedinica koje traže naoružanje.'}</p>}
      {full.length ? (
        <p className="ks-brief-full"><span className="ui-muted">{short.length ? 'Bez manjka' : 'U jedinicama'}</span>
          {full.map((row) => <span key={row.value}>{name(row)} {formatRoundedNumber(row.current)}</span>)}
        </p>
      ) : null}
      {short.some(({ value }) => value === 'small_arms') ? (
        <p className="ui-muted army-card-note">Mjesto za ostalo naoružanje jedinica otvaraju tek vojnici sa puškom, pa se taj manjak vidi kada puške stignu.</p>
      ) : null}
    </GamePanel>
  );
}

export default BriefShortage;
