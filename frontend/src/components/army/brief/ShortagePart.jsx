import { describeShortage } from '../../../utils/armyBriefUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { pickPlural } from '../../../utils/pluralUi';
import { GameButton } from '../../ui';
import SupplyBar from './SupplyBar';
import WearBrief from './WearBrief';

// Jedno dugme po kategoriji: dok Rezerva ima šta da da, popuna; poslije toga narudžba. Kad je sve na putu, dugmeta nema.
function ShortageAction({ row, isFirst, isSaving, resolveOrderLink, onRefill, onOpenCategory }) {
  const variant = isFirst ? 'primary' : 'secondary';
  if (row.refillable > 0 && onRefill) {
    return <GameButton size="small" variant={variant} disabled={isSaving} title="Prebaci najbolje naoružanje iz Rezerve u jedinice kojima fali" onClick={() => onRefill(row.value)}>Popuni iz Rezerve ({formatRoundedNumber(row.refillable)})</GameButton>;
  }
  if (row.missing <= 0) return null;
  if (row.toBuy <= 0) return <span className="is-covered">pokriveno</span>;
  const link = resolveOrderLink?.(row.value);
  return link
    ? <GameButton size="small" variant={variant} to={link} aria-label={`Naruči ${formatRoundedNumber(row.toBuy)}: ${row.label}`}>Naruči {formatRoundedNumber(row.toBuy)}</GameButton>
    : <GameButton size="small" onClick={() => onOpenCategory(row.label)}>Otvori naoružanje</GameButton>;
}

// Čime je manjak pokriven i gdje stoji višak (broj je na traci, a ovdje samo kad je na dva mjesta); bez jednog i drugog piše koliko jedinica čeka.
function describeCover({ arriving, excess, fromReserve, missing, surplus, unitCount }) {
  const inReserve = surplus - excess;
  const text = [
    fromReserve > 0 ? `u Rezervi čeka ${formatRoundedNumber(fromReserve)}` : '',
    arriving > 0 ? `naručeno ${formatRoundedNumber(arriving)}` : '',
    inReserve > 0 ? `višak u Rezervi${excess > 0 ? ` ${formatRoundedNumber(inReserve)}` : ''}` : '',
    excess > 0 ? `višak u ${missing > 0 ? 'drugim ' : ''}jedinicama${inReserve > 0 ? ` ${formatRoundedNumber(excess)}` : ''}` : ''
  ].filter(Boolean).join(' · ');
  if (text) return text;
  return missing > 0 ? `u ${formatRoundedNumber(unitCount)} ${pickPlural(unitCount, ['jedinici', 'jedinice', 'jedinica'])}` : 'popunjeno';
}

function ShortageRow({ row, ...action }) {
  return (
    <tr>
      <th scope="row">
        <button type="button" className="ks-army-link" title={`Otvori naoružanje: ${row.label}`} onClick={() => action.onOpenCategory(row.label)}>{row.label}</button>
        <small>{describeCover(row)}</small>
      </th>
      <td className="is-bar">
        <SupplyBar row={row} />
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
          {row.label}
        </button>
      ))}
    </p>
  );
}

// Šta mi fali (REQ-SW-1431): po kategoriji ima, treba i stvarno fali sa jednim dugmetom, višak na istoj traci (REQ-SW-1509), a na dnu pohabana oprema (REQ-SW-1502).
function ShortagePart({ brief, unitCount, wear, isSaving, resolveOrderLink, onRefill, onOpenCategory, onOpenWorn, onOpenWornCategory }) {
  const finding = describeShortage(brief, unitCount);
  const rows = unitCount > 0 ? [...brief.short, ...brief.full] : [];
  const riflesShort = brief.short.some(({ value }) => value === 'small_arms');
  return (
    <section className="ks-panel ks-army-part is-shortage" aria-labelledby="pregled-fali">
      <header>
        <h2 id="pregled-fali">Šta mi fali</h2>
        <p className={finding.isShort ? 'is-short' : undefined}>{finding.text}</p>
      </header>
      {rows.length ? (
        <table className="ks-army-shortage">
          <thead>
            <tr>
              <th scope="col">Naoružanje</th>
              <th scope="col" className="is-bar"><span className="ks-army-supply-head" title="Desno od crte je ono što ostaje kad se sve jedinice popune iz Rezerve">Višak</span></th>
              <th scope="col" title="Svi komadi vojske, sa Rezervom">Ima</th>
              <th scope="col" title="Koliko jedinice traže po formaciji">Treba</th>
              <th scope="col" title="Manjak poslije Rezerve i naručenog">Stvarno fali</th>
              <th scope="col"><span className="visually-hidden">Radnja</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <ShortageRow key={row.value} row={row} isFirst={index === 0} isSaving={isSaving} resolveOrderLink={resolveOrderLink} onRefill={onRefill} onOpenCategory={onOpenCategory} />
            ))}
          </tbody>
        </table>
      ) : null}
      <CategoryLine label="Jedinice ne traže:" rows={unitCount > 0 ? brief.unused : []} onOpenCategory={onOpenCategory} />
      {riflesShort ? <p className="ks-army-line is-note">Kad puške stignu, „Treba“ raste: ljudi bez pušaka ne dobijaju mjesto za ostalo naoružanje.</p> : null}
      <WearBrief wear={wear} onOpenWorn={onOpenWorn} onOpenWornCategory={onOpenWornCategory} />
    </section>
  );
}

export default ShortagePart;
