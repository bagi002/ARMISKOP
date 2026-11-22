// Oznaka strane u boji drzave (SVG umjesto inline stila, REQ-SW-627).
function BattleSideSwatch({ color, size = 10 }) {
  return (
    <svg className="br-swatch" width={size} height={size} viewBox="0 0 10 10" aria-hidden="true">
      <rect width="10" height="10" fill={color} />
    </svg>
  );
}

export default BattleSideSwatch;
