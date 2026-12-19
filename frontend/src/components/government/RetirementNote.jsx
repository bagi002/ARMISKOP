// Potezi do penzije kandidata ili ministra; upozorenje kad je ostalo malo poteza (REQ-SW-1183).
function RetirementNote({ retirement }) {
  if (!retirement) return null;
  return (
    <small className={`gov-retirement${retirement.warning ? ' is-warning' : ''}`} role={retirement.warning ? 'note' : undefined}>
      {retirement.warning ? '⚠ ' : ''}{retirement.text}
    </small>
  );
}

export default RetirementNote;
