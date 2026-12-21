import { formatRoundedNumber } from '../../../utils/displayNumber';

// Manjak kategorije uz zbirni broj (REQ-SW-1335): koliko fali, koliko je naručeno i koliko stvarno fali.
// Rezerva se odbija od stvarnog manjka; naručeno stiže u Rezervu, pa ga dijele sve jedinice vojske.
function ArmyShortageNote({ row }) {
  const { missing = 0, arriving = 0, fromReserve = 0, toBuy = 0 } = row;
  if (missing <= 0 && arriving <= 0) return null;
  const title = missing > 0
    ? `Fali ${formatRoundedNumber(missing)} po formaciji. Rezerva pokriva ${formatRoundedNumber(fromReserve)}, naručeno je ${formatRoundedNumber(arriving)} za cijelu vojsku. Stvarno fali ${formatRoundedNumber(toBuy)}.`
    : `Naručeno ${formatRoundedNumber(arriving)}; po formaciji ne fali ništa.`;
  return (
    <small className="army-shortage-note" title={title}>
      {missing > 0 ? <span>fali {formatRoundedNumber(missing)}</span> : null}
      {arriving > 0 ? <span className="is-ordered">naručeno {formatRoundedNumber(arriving)}</span> : null}
      {missing > 0 ? (toBuy > 0
        ? <b className="is-short">stvarno fali {formatRoundedNumber(toBuy)}</b>
        : <b className="is-covered">pokriveno</b>) : null}
    </small>
  );
}

export default ArmyShortageNote;
