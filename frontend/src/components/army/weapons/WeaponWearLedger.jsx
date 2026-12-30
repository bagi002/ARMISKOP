import { DataTable } from '../../ui';
import { formatWearShare } from '../../../utils/armyWearUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';

const dash = <span className="ks-army-none">—</span>;

function WearCell({ count, share, className }) {
  if (count <= 0) return dash;
  return <span className="ks-army-missing"><strong className={className}>{formatWearShare(share)}</strong><small>{formatRoundedNumber(count)} kom</small></span>;
}

const outdated = (row) => <WearCell count={row.outdated} share={row.outdatedShare} />;
const worn = (row) => <WearCell count={row.worn} share={row.wornShare} />;
const renewal = (row) => <WearCell count={row.renewal} share={row.renewalShare} />;
const deadEnd = (row) => <WearCell count={row.deadEnd} share={row.deadEndShare} className="is-short" />;
const modernizable = (row) => (row.modernizable > 0 ? `${formatRoundedNumber(row.modernizable)} kom` : dash);

const columns = [
  { key: 'label', label: 'Kategorija', rowHeader: true },
  { key: 'quantity', label: 'Ima', title: 'Svi komadi vojske, sa Rezervom', numeric: true, sortable: true, render: ({ quantity }) => formatRoundedNumber(quantity) },
  { key: 'outdatedShare', label: 'Zastarjelo', title: 'Najmanje 20 godina od kupovine, bez modernizacije', numeric: true, sortable: true, render: outdated },
  { key: 'wornShare', label: 'Pohabano', title: 'Stanje ispod 70%', numeric: true, sortable: true, render: worn },
  { key: 'renewalShare', label: 'Ukupno za obnovu', title: 'Zastarjelo ili pohabano; komad koji je oboje broji se jednom', numeric: true, sortable: true, render: renewal },
  { key: 'modernizable', label: 'Može se modernizovati', title: 'Dio za obnovu kojem modernizacija još pomaže', numeric: true, sortable: true, render: modernizable },
  { key: 'deadEndShare', label: 'Ne može se modernizovati', title: 'Dio za obnovu na najvišem nivou (3/3) ili na maksimumu kategorije; treba ga zamijeniti', numeric: true, sortable: true, className: 'ks-army-real', render: deadEnd }
];

// Koji je dio svake kategorije zastario ili pohaban i šta od toga može samo u zamjenu (REQ-SW-1500). Red otvara inventar kategorije.
function WeaponWearLedger({ wear, onOpenCategory }) {
  const { rows, total } = wear;
  return (
    <section className="ks-army-wear-ledger" aria-label="Zastarjelo i pohabano naoružanje">
      {total.deadEnd > 0 ? (
        <p><strong className="is-short">{formatRoundedNumber(total.deadEnd)} kom se više ne može modernizovati</strong> i treba ih zamijeniti novim. U spisku imaju oznaku „za zamjenu“.</p>
      ) : null}
      <DataTable label="Zastarjelo i pohabano naoružanje" columns={columns} rows={rows} rowKey="value" onSelect={({ label }) => onOpenCategory(label)}
        emptyTitle="Nema naoružanja"
        footer={(
          <tr>
            <th scope="row">Ukupno</th>
            <td>{formatRoundedNumber(total.quantity)}</td>
            <td>{outdated(total)}</td>
            <td>{worn(total)}</td>
            <td>{renewal(total)}</td>
            <td>{modernizable(total)}</td>
            <td className="ks-army-real">{deadEnd(total)}</td>
          </tr>
        )} />
    </section>
  );
}

export default WeaponWearLedger;
