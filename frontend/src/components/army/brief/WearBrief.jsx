import { describeWear, formatWearShare } from '../../../utils/armyWearUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, SegmentFillBar } from '../../ui';

// U redu, za modernizaciju i za zamjenu su dijelovi trake i zajedno daju 100%; pohabano i zastarjelo je razlog i smije se preklopiti.
const COLUMNS = Object.freeze([
  { key: 'good', label: 'U redu', tone: 'is-good', title: 'Stanje najmanje 70% i poeni najmanje 60% prosjeka ponude na tržištu' },
  { key: 'worn', label: 'Pohabano', title: 'Stanje ispod 70%. Isti komad može biti i zastario.' },
  { key: 'outdated', label: 'Zastarjelo', title: 'Komad vrijedi manje od 60% prosjeka ponude iste kategorije na tržištu. Isti komad može biti i pohaban.' },
  { key: 'upgradable', label: 'Za modernizaciju', tone: 'is-upgradable', title: 'Pohabano ili zastarjelo, a modernizacija ga još može popraviti' },
  { key: 'deadEnd', label: 'Za zamjenu', tone: 'is-dead-end', title: 'Pohabano ili zastarjelo, a modernizacija mu više ne pomaže' }
]);

function WearShare({ row, column }) {
  const count = row[column.key];
  if (count <= 0) return <td className="is-none">—</td>;
  return <td className={column.tone}><strong>{formatWearShare(row[`${column.key}Share`])}</strong> <small>{formatRoundedNumber(count)}</small></td>;
}

function WearRow({ row, onOpenWornCategory }) {
  return (
    <tr title={describeWear(row)}>
      <th scope="row">
        {row.renewal > 0 ? <button type="button" className="ks-army-link" onClick={() => onOpenWornCategory(row.value)}>{row.label}</button> : row.label}
      </th>
      <td className="is-bar">
        <SegmentFillBar label={describeWear(row)} segments={[
          { key: 'good', width: row.goodShare, className: 'is-active' },
          { key: 'upgradable', width: row.upgradableShare, className: 'is-ordered' },
          { key: 'deadEnd', width: row.deadEndShare, className: 'is-dead-end' }
        ]} />
      </td>
      {COLUMNS.map((column) => <WearShare key={column.key} row={row} column={column} />)}
    </tr>
  );
}

// Stanje naoružanja na Pregledu (REQ-SW-1502, REQ-SW-1506): red po kategoriji koju vojska ima, najgora prva, sa procentom i brojem komada.
// Rezerva se ne broji (REQ-SW-1514).
function WearBrief({ wear, onOpenWorn, onOpenWornCategory }) {
  const { total } = wear;
  if (total.quantity <= 0) return null;
  if (total.renewal <= 0) return <p className="ks-army-line is-note">Jedinice nemaju pohabanu ni zastarjelu opremu.</p>;
  const rows = [...wear.rows].sort((left, right) => right.renewalShare - left.renewalShare);
  return (
    <section className="ks-army-wear" aria-labelledby="pregled-pohabano">
      <header>
        <h3 id="pregled-pohabano" title="Oprema u jedinicama kopnene vojske, RV i PVO. Rezerva se ne broji.">Stanje naoružanja u jedinicama</h3>
        <p>
          <strong className="is-warn">{formatRoundedNumber(total.renewal)} kom</strong> za obnovu
          {total.deadEnd > 0 ? <>, od toga <strong className="is-short">{formatRoundedNumber(total.deadEnd)}</strong> samo za zamjenu</> : null}
        </p>
        <GameButton size="small" onClick={onOpenWorn}>Pokaži za obnovu</GameButton>
      </header>
      <table>
        <thead>
          <tr>
            <th scope="col">Naoružanje</th>
            <th scope="col" className="is-bar"><span className="visually-hidden">Odnos</span></th>
            {COLUMNS.map(({ key, label, tone, title }) => <th key={key} scope="col" className={tone} title={title}>{label}</th>)}
          </tr>
        </thead>
        <tbody>{rows.map((row) => <WearRow key={row.value} row={row} onOpenWornCategory={onOpenWornCategory} />)}</tbody>
      </table>
    </section>
  );
}

export default WearBrief;
