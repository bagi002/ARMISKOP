import { useMemo } from 'react';
import { DataTable, GameButton, GamePanel } from '../ui';
import { buildCategoryLedger } from '../../utils/armyUnitShortageUi';
import { formatRoundedNumber } from '../../utils/displayNumber';

const dash = <span className="ks-army-none">—</span>;
const count = (value) => (value > 0 ? formatRoundedNumber(value) : dash);

function RealShortage({ missing, toBuy }) {
  if (missing <= 0) return dash;
  return toBuy > 0 ? <strong className="is-short">{formatRoundedNumber(toBuy)}</strong> : <span className="is-covered">pokriveno</span>;
}

const columns = [
  { key: 'label', label: 'Kategorija', rowHeader: true },
  { key: 'quantity', label: 'Ima', title: 'Svi komadi vojske, sa Rezervom', numeric: true, sortable: true, render: ({ quantity }) => formatRoundedNumber(quantity) },
  {
    key: 'missing', label: 'Fali', title: 'Manjak u jedinicama po formacijskim tablicama', numeric: true, sortable: true,
    render: ({ missing, shortUnits }) => (missing > 0
      ? <span className="ks-army-missing">{formatRoundedNumber(missing)}<small>u {formatRoundedNumber(shortUnits)} jed.</small></span> : dash)
  },
  { key: 'fromReserve', label: 'Iz Rezerve', title: 'Dio manjka koji pokriva Rezerva', numeric: true, sortable: true, render: ({ fromReserve }) => count(fromReserve) },
  { key: 'incoming', label: 'Naručeno', title: 'Komadi iz otvorenih ugovora koji još nisu stigli', numeric: true, sortable: true, render: ({ incoming }) => (incoming > 0 ? `+${formatRoundedNumber(incoming)}` : dash) },
  { key: 'toBuy', label: 'Stvarno fali', title: 'Manjak poslije Rezerve i naručenog', numeric: true, sortable: true, className: 'ks-army-real', render: (row) => <RealShortage missing={row.missing} toBuy={row.toBuy} /> },
  { key: 'points', label: 'Poeni', numeric: true, sortable: true, render: ({ points }) => (points > 0 ? formatRoundedNumber(points) : dash) },
  { key: 'share', label: 'Udio', title: 'Udio u trenutnim poenima vojske', numeric: true, sortable: true, render: ({ share }) => (share > 0 ? `${formatRoundedNumber(share)}%` : dash) },
  {
    key: 'plannedShare', label: 'Udio (sa nar.)', title: 'Udio kategorije u ukupnim poenima računato sa naručenim naoružanjem',
    numeric: true, sortable: true,
    render: ({ plannedShare, plannedPoints, incomingPoints }) => (plannedShare > 0
      ? <span title={incomingPoints > 0 ? `Poeni sa naručenim: ${formatRoundedNumber(plannedPoints)} BP` : undefined}>
          {formatRoundedNumber(plannedShare)}%
        </span>
      : dash)
  },
  { key: 'typeCount', label: 'Tipova', numeric: true, sortable: true, render: ({ typeCount }) => count(typeCount) }
];

function resolveFinding({ missing, toBuy }, unitCount) {
  if (unitCount === 0) return 'Vojska još nema jedinica';
  if (missing === 0) return 'Sve jedinice su popunjene';
  return toBuy > 0 ? `Stvarno fali ${formatRoundedNumber(toBuy)} kom` : 'Manjak pokrivaju Rezerva i narudžbe';
}

// Naoružanje po kategorijama sa manjkom u istom redu (REQ-SW-1335): ima, fali, naručeno i koliko stvarno fali.
// Red otvara inventar kategorije (REQ-SW-271, REQ-SW-465).
function ArmyCategoryLedger({ categories, shortage, unitCount, isSaving, onOpenCategory, onRefill }) {
  const { rows, total } = useMemo(() => buildCategoryLedger(categories, shortage), [categories, shortage]);
  const riflesShort = shortage.some(({ value }) => value === 'small_arms');
  return (
    <GamePanel className="ks-army-category-ledger" aria-label="Naoružanje po kategorijama">
      <header className="army-card-head">
        <h2>Naoružanje i manjak</h2>
        <span className={`ks-army-finding${total.toBuy > 0 ? ' is-short' : ''}`}>{resolveFinding(total, unitCount)}</span>
        {total.fromReserve > 0 && onRefill ? (
          <div className="army-card-head-action">
            <GameButton size="small" disabled={isSaving} onClick={onRefill}
              title="Prebaci najbolje naoružanje iz Rezerve u sve jedinice do formacijske tablice">
              Popuni iz Rezerve ({formatRoundedNumber(total.fromReserve)})
            </GameButton>
          </div>
        ) : null}
      </header>
      <DataTable label="Naoružanje po kategorijama" columns={columns} rows={rows} rowKey="key" onSelect={({ label }) => onOpenCategory(label)}
        footer={(
          <tr>
            <th scope="row">Ukupno</th>
            <td>{formatRoundedNumber(total.quantity)}</td>
            <td>{count(total.missing)}</td>
            <td>{count(total.fromReserve)}</td>
            <td>{total.incoming > 0 ? `+${formatRoundedNumber(total.incoming)}` : dash}</td>
            <td className="ks-army-real"><RealShortage missing={total.missing} toBuy={total.toBuy} /></td>
            <td>{count(total.points)}</td>
            <td>{total.points > 0 ? '100%' : dash}</td>
            <td title={total.incomingPoints > 0 ? `Ukupno sa naručenim: ${formatRoundedNumber(total.plannedPoints)} BP` : undefined}>
              {total.plannedPoints > 0 ? '100%' : dash}
            </td>
            <td />
          </tr>
        )} />
      {riflesShort ? (
        <p className="ui-muted army-card-note">Mjesto za ostalo naoružanje jedinica otvaraju tek vojnici sa puškom, pa se taj manjak vidi kada puške stignu.</p>
      ) : null}
    </GamePanel>
  );
}

export default ArmyCategoryLedger;
