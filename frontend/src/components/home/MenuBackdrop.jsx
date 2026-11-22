// Animirana takticka mapa iza glavnog menija: heks mreza, teritorije, front, jedinice, radar (REQ-SW-569).
// Ukrasni sloj: bez interakcije i sakriven od citaca ekrana.
const TERRITORIES = [
  { key: 'west', d: 'M120 140 L420 90 L560 180 L600 360 L520 470 L380 520 L220 470 L140 330 Z' },
  { key: 'north', d: 'M560 180 L820 110 L1080 160 L1150 320 L980 400 L760 390 L600 360 Z' },
  { key: 'south', d: 'M380 520 L520 470 L600 360 L760 390 L820 560 L700 720 L480 760 L340 660 Z' },
  { key: 'east', d: 'M980 400 L1150 320 L1400 260 L1500 450 L1420 640 L1180 700 L1000 600 L820 560 L760 390 Z' },
  { key: 'coast', d: 'M820 560 L1000 600 L1180 700 L1120 840 L860 860 L700 720 Z' }
];

const UNITS = [
  { x: 690, y: 300, side: 'own' }, { x: 880, y: 330, side: 'own' }, { x: 470, y: 380, side: 'own' },
  { x: 1060, y: 450, side: 'enemy' }, { x: 1230, y: 400, side: 'enemy' }, { x: 1150, y: 560, side: 'enemy' }
];

const CITIES = [[330, 300], [760, 230], [560, 610], [1290, 500], [960, 740], [1000, 270]];

function UnitMarker({ x, y, side }) {
  return (
    <g className={`mm-unit mm-unit-${side}`} transform={`translate(${x} ${y})`}>
      <circle className="mm-unit-pulse" r="18" />
      <rect x="-14" y="-9" width="28" height="18" />
      <path d="M-14 -9 L14 9 M14 -9 L-14 9" />
    </g>
  );
}

function MenuBackdrop() {
  return (
    <div className="mm-backdrop" aria-hidden="true">
      <svg className="mm-map" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="mm-hex" width="40" height="69" patternUnits="userSpaceOnUse">
            <path d="M20 0 L40 11.5 L40 34.5 L20 46 L0 34.5 L0 11.5 Z M20 46 L20 69" />
          </pattern>
          <marker id="mm-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0 L10 5 L0 10 Z" className="mm-arrow-head" />
          </marker>
        </defs>
        <rect className="mm-hex-grid" width="1600" height="900" fill="url(#mm-hex)" />
        {TERRITORIES.map((territory) => (
          <path key={territory.key} d={territory.d} className={`mm-territory mm-territory-${territory.key}`} />
        ))}
        <path className="mm-front" d="M600 360 L760 390 L980 400 L1150 320" />
        <path className="mm-attack" d="M1300 470 Q 1150 430 1010 340" markerEnd="url(#mm-arrow)" />
        <path className="mm-attack mm-attack-own" d="M520 420 Q 650 470 760 520" markerEnd="url(#mm-arrow)" />
        {CITIES.map(([x, y]) => <circle key={`${x}-${y}`} className="mm-city" cx={x} cy={y} r="5" />)}
        {UNITS.map((unit) => <UnitMarker key={`${unit.x}-${unit.y}`} {...unit} />)}
      </svg>
      <div className="mm-radar" />
      <div className="mm-scanlines" />
      <div className="mm-vignette" />
    </div>
  );
}

export default MenuBackdrop;
