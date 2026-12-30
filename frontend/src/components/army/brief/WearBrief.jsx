import { formatWearShare } from '../../../utils/armyWearUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, SegmentFillBar } from '../../ui';

function describeRow({ label, quantity, worn, outdated, deadEnd }) {
  return [
    `${label}: pohabano ${formatRoundedNumber(worn)}, zastarjelo ${formatRoundedNumber(outdated)} od ${formatRoundedNumber(quantity)} kom`,
    deadEnd > 0 ? `samo za zamjenu ${formatRoundedNumber(deadEnd)}` : ''
  ].filter(Boolean).join(', ');
}

// Pohabano i zastarjelo na Pregledu (REQ-SW-1502): jedna traka po kategoriji, najgora prva. Crveno je dio koji modernizacija više ne popravlja.
function WearBrief({ wear, onOpenWorn, onOpenWornCategory }) {
  const { total } = wear;
  if (total.quantity <= 0) return null;
  if (total.renewal <= 0) return <p className="ks-army-line is-note">Nema pohabane ni zastarjele opreme.</p>;
  const rows = wear.rows.filter(({ renewal }) => renewal > 0).sort((left, right) => right.renewalShare - left.renewalShare);
  return (
    <section className="ks-army-wear" aria-labelledby="pregled-pohabano">
      <header>
        <h3 id="pregled-pohabano">Pohabano i zastarjelo</h3>
        <p>
          <strong className="is-warn">{formatRoundedNumber(total.renewal)} kom</strong> za obnovu
          {total.deadEnd > 0 ? <>, od toga <strong className="is-short">{formatRoundedNumber(total.deadEnd)}</strong> samo za zamjenu</> : null}
        </p>
        <GameButton size="small" onClick={onOpenWorn}>Pokaži za obnovu</GameButton>
      </header>
      <ul>
        {rows.map((row) => (
          <li key={row.value} title={describeRow(row)}>
            <button type="button" className="ks-army-link" onClick={() => onOpenWornCategory(row.value)}>{row.label}</button>
            <SegmentFillBar label={describeRow(row)} segments={[
              { key: 'deadEnd', width: row.deadEndShare, className: 'is-dead-end' },
              { key: 'renewal', width: row.renewalShare - row.deadEndShare, className: 'is-ordered' }
            ]} />
            <strong>{formatWearShare(row.renewalShare)}</strong>
            <small>{formatRoundedNumber(row.renewal)} kom</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default WearBrief;
