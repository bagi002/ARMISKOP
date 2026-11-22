// Linijske ikone modova igre za ekran "Nova igra" (REQ-SW-569).
function Person({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cx="0" cy="-8" r="6" />
      <path d="M-11 12 Q-11 1 0 1 Q11 1 11 12" />
    </g>
  );
}

function Crown({ x, y, scale = 1 }) {
  return <path transform={`translate(${x} ${y}) scale(${scale})`} d="M-12 4 L-12 -8 L-6 -2 L0 -10 L6 -2 L12 -8 L12 4 Z" />;
}

const ICONS = {
  gm: (
    <>
      <Crown x={32} y={16} />
      <Person x={32} y={44} />
    </>
  ),
  gm_multiplayer: (
    <>
      <Crown x={32} y={14} scale={0.8} />
      <Person x={14} y={46} scale={0.8} />
      <Person x={32} y={42} scale={0.8} />
      <Person x={50} y={46} scale={0.8} />
    </>
  ),
  single_player: (
    <>
      <Person x={18} y={38} />
      <rect x="38" y="22" width="18" height="18" rx="2" />
      <path d="M43 22 v-4 M51 22 v-4 M43 40 v4 M51 40 v4 M38 27 h-4 M38 35 h-4 M56 27 h4 M56 35 h4" />
    </>
  ),
  multiplayer: (
    <>
      <Person x={14} y={38} scale={0.85} />
      <Person x={50} y={38} scale={0.85} />
      <path d="M26 22 h12 M34 18 l4 4 l-4 4 M38 30 h-12 M30 26 l-4 4 l4 4" />
    </>
  )
};

function GameModeIcon({ modeKey }) {
  return (
    <svg className="mm-mode-icon" viewBox="0 0 64 64" aria-hidden="true">
      {ICONS[modeKey] ?? ICONS.gm}
    </svg>
  );
}

export default GameModeIcon;
