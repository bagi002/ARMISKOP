import { formatRoundedNumber } from '../../../utils/displayNumber';

// Skala je ista u svim redovima: 100 je „treba“, a desno od crte staje višak do još pola potrebnog.
const NEED = 100;
const LIMIT = 150;

function buildSupplySegments({ arriving, fromReserve, missing, need, surplus, toBuy }) {
  const share = (value) => (need > 0 ? (value / need) * NEED : 0);
  let cursor = 0;
  const parts = [['is-active', need - missing], ['is-reserve', fromReserve], ['is-ordered', arriving], ['is-missing', toBuy]].map(([className, value]) => {
    const width = Math.min(NEED - cursor, share(value));
    const part = { className, x: cursor, width };
    cursor += width;
    return part;
  });
  const extra = need > 0 ? share(surplus) : surplus > 0 ? Infinity : 0;
  parts.push({ className: 'is-surplus', x: NEED, width: Math.min(LIMIT - NEED, extra) });
  return { parts: parts.filter(({ width }) => width > 0), isCut: extra > LIMIT - NEED };
}

// Popuna kategorije na jednoj traci (REQ-SW-1509): do crte je ono što jedinice traže, a preko nje višak sa brojem.
function SupplyBar({ row }) {
  const { parts, isCut } = buildSupplySegments(row);
  const label = [
    row.need > 0 ? `Popunjeno ${Math.floor(((row.need - row.missing) / row.need) * 100)}%` : 'Jedinice ne traže',
    row.toBuy > 0 ? `fali ${formatRoundedNumber(row.toBuy)}` : '',
    row.surplus > 0 ? `višak ${formatRoundedNumber(row.surplus)}` : ''
  ].filter(Boolean).join(', ');
  return (
    <span className="ks-army-supply">
      {row.surplus > 0 ? <b>+{formatRoundedNumber(row.surplus)}</b> : null}
      <svg viewBox={`0 0 ${LIMIT} 20`} preserveAspectRatio="none" role="img" aria-label={label}>
        <rect className="ui-fill-track" y="5" width={NEED} height="10" />
        {parts.map(({ className, x, width }) => <rect key={className} className={`ui-segment-value ${className}`} x={x} y="5" width={width} height="10" />)}
        {isCut ? <rect className="is-cut" x={LIMIT - 7} y="5" width="2" height="10" /> : null}
        <rect className="is-need" x={NEED - 0.5} width="1" height="20" />
      </svg>
    </span>
  );
}

export { buildSupplySegments };
export default SupplyBar;
