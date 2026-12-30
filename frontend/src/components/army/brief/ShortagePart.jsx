import { describeShortage } from '../../../utils/armyBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { pickPlural } from '../../../utils/pluralUi';
import { GameButton, SegmentFillBar } from '../../ui';

// Jedno dugme po kategoriji: dok Rezerva ima šta da da, popuna; poslije toga narudžba. Kad je sve na putu, dugmeta nema.
function ShortageAction({ row, isFirst, isSaving, resolveOrderLink, onRefill, onOpenCategory }) {
  const variant = isFirst ? 'primary' : 'secondary';
  if (row.refillable > 0 && onRefill) {
    return <GameButton size="small" variant={variant} disabled={isSaving} title="Prebaci najbolje naoružanje iz Rezerve u jedinice kojima fali" onClick={() => onRefill(row.value)}>Popuni iz Rezerve ({formatRoundedNumber(row.refillable)})</GameButton>;
  }
  if (row.toBuy <= 0) return <span className="is-covered">pokriveno</span>;
  const link = resolveOrderLink?.(row.value);
  return link
    ? <GameButton size="small" variant={variant} to={link} aria-label={`Naruči ${formatRoundedNumber(row.toBuy)}: ${row.label}`}>Naruči {formatRoundedNumber(row.toBuy)}</GameButton>
    : <GameButton size="small" onClick={() => onOpenCategory(row.label)}>Otvori naoružanje</GameButton>;
}

function describeCover({ arriving, excess, fromReserve }) {
  return [
    fromReserve > 0 ? `u Rezervi čeka ${formatRoundedNumber(fromReserve)}` : '',
    arriving > 0 ? `naručeno ${formatRoundedNumber(arriving)}` : '',
    excess > 0 ? `u drugim jedinicama višak ${formatRoundedNumber(excess)}` : ''
  ].filter(Boolean).join(' · ');
}

function ShortageRow({ row, ...action }) {
  const share = (value) => (row.need > 0 ? (value / row.need) * 100 : 0);
  const cover = describeCover(row);
  return (
    <tr>
      <th scope="row">
        <button type="button" className="ks-army-link" title={`Otvori naoružanje: ${row.label}`} onClick={() => action.onOpenCategory(row.label)}>{row.label}</button>
        <small>{cover || `u ${formatRoundedNumber(row.unitCount)} ${pickPlural(row.unitCount, ['jedinici', 'jedinice', 'jedinica'])}`}</small>
      </th>
      <td className="is-bar">
        <SegmentFillBar label={`Popunjeno ${Math.floor(share(row.need - row.missing))}%`} segments={[
          { key: 'units', width: share(row.need - row.missing), className: 'is-active' },
          { key: 'reserve', width: share(row.fromReserve), className: 'is-reserve' },
          { key: 'ordered', width: share(row.arriving), className: 'is-ordered' }
        ]} />
      </td>
      <td>{formatRoundedNumber(row.have)}</td>
      <td>{formatRoundedNumber(row.need)}</td>
      <td className="is-real">{row.toBuy > 0 ? <strong>{formatRoundedNumber(row.toBuy)}</strong> : '0'}</td>
      <td className="is-action"><ShortageAction row={row} {...action} /></td>
    </tr>
  );
}

function CategoryLine({ label, rows, onOpenCategory }) {
  if (!rows.length) return null;
  return (
    <p className="ks-army-line">
      <span>{label}</span>
      {rows.map((row) => (
        <button key={row.value} type="button" className="ks-army-link" onClick={() => onOpenCategory(row.label)}>
          {row.label}{row.have > 0 ? <b>{formatRoundedNumber(row.have)}{row.need > 0 ? ` / ${formatRoundedNumber(row.need)}` : ''}</b> : null}
        </button>
      ))}
    </p>
  );
}

// Šta mi fali (REQ-SW-1431): po kategoriji ima, treba i stvarno fali sa jednim dugmetom, a kategorije bez manjka u jednom redu.
function ShortagePart({ brief, unitCount, wornStacks, deadEndStacks = 0, isSaving, resolveOrderLink, onRefill, onOpenCategory, onOpenWorn }) {
  const finding = describeShortage(brief, unitCount);
  const riflesShort = brief.short.some(({ value }) => value === 'small_arms');
  return (
    <section className="ks-panel ks-army-part is-shortage" aria-labelledby="pregled-fali">
      <header>
        <h2 id="pregled-fali">Šta mi fali</h2>
        <p className={finding.isShort ? 'is-short' : undefined}>{finding.text}</p>
      </header>
      {brief.short.length ? (
        <table className="ks-army-shortage">
          <thead>
            <tr>
              <th scope="col">Naoružanje</th>
              <th scope="col" className="is-bar"><span className="visually-hidden">Popunjenost</span></th>
              <th scope="col" title="Svi komadi vojske, sa Rezervom">Ima</th>
              <th scope="col" title="Koliko jedinice traže po formaciji">Treba</th>
              <th scope="col" title="Manjak poslije Rezerve i naručenog">Stvarno fali</th>
              <th scope="col"><span className="visually-hidden">Radnja</span></th>
            </tr>
          </thead>
          <tbody>
            {brief.short.map((row, index) => (
              <ShortageRow key={row.value} row={row} isFirst={index === 0} isSaving={isSaving} resolveOrderLink={resolveOrderLink} onRefill={onRefill} onOpenCategory={onOpenCategory} />
            ))}
          </tbody>
        </table>
      ) : null}
      <CategoryLine label="Bez manjka:" rows={brief.full} onOpenCategory={onOpenCategory} />
      <CategoryLine label="Jedinice ne traže:" rows={unitCount > 0 ? brief.unused : []} onOpenCategory={onOpenCategory} />
      {riflesShort ? <p className="ks-army-line is-note">Jedinica dobija mjesto za ostalo naoružanje tek kad njeni ljudi imaju puške, pa se „Treba“ poveća kada puške stignu.</p> : null}
      {wornStacks > 0 ? (
        <footer>
          <p><strong className="is-warn">{formatRoundedNumber(wornStacks)}</strong> {pickPlural(wornStacks, ['serija opreme traži', 'serije opreme traže', 'serija opreme traži'])} obnovu ili povlačenje.
            {deadEndStacks > 0 ? <> <strong className="is-short">{formatRoundedNumber(deadEndStacks)}</strong> se više ne može modernizovati.</> : null}</p>
          <GameButton size="small" onClick={onOpenWorn}>Pokaži za obnovu</GameButton>
        </footer>
      ) : null}
    </section>
  );
}

export default ShortagePart;
