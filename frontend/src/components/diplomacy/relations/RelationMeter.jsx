import useSlidingValue from '../../../hooks/useSlidingValue';

// Traka odnosa od -100 do 100, puni se od sredine. U redu je dekorativna (broj stoji uz nju).
// Klizi preko sredine: polovina trake se sužava i okreće (REQ-SW-1414); motionKey pamti odnos preko poteza.
function RelationMeter({ value, label = null, motionKey }) {
  const semantics = label
    ? { role: 'meter', 'aria-label': label, 'aria-valuemin': -100, 'aria-valuemax': 100, 'aria-valuenow': value }
    : { 'aria-hidden': true };
  const shown = useSlidingValue(value, motionKey && `odnos:${motionKey}`);
  return (
    <span className={`rel-meter ${value < 0 ? 'is-negative' : 'is-positive'}`} {...semantics}>
      <i style={{ transform: `scaleX(${shown / 100})` }} />
    </span>
  );
}

export default RelationMeter;
