// Mirna karta iza glavnog menija (REQ-SW-569, REQ-SW-959): heks mreza, teritorije, granica i gradovi, bez animacije.
// Ukrasni sloj: bez interakcije i sakriven od citaca ekrana.
const TERRITORIES = [
  { key: 'west', d: 'M120 140 L420 90 L560 180 L600 360 L520 470 L380 520 L220 470 L140 330 Z' },
  { key: 'north', d: 'M560 180 L820 110 L1080 160 L1150 320 L980 400 L760 390 L600 360 Z' },
  { key: 'south', d: 'M380 520 L520 470 L600 360 L760 390 L820 560 L700 720 L480 760 L340 660 Z' },
  { key: 'east', d: 'M980 400 L1150 320 L1400 260 L1500 450 L1420 640 L1180 700 L1000 600 L820 560 L760 390 Z' },
  { key: 'coast', d: 'M820 560 L1000 600 L1180 700 L1120 840 L860 860 L700 720 Z' }
];

const CITIES = [[330, 300], [760, 230], [560, 610], [1290, 500], [960, 740], [1000, 270]];

function MenuBackdrop() {
  return (
    <div className="mm-backdrop" aria-hidden="true">
      <svg className="mm-map" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="mm-hex" width="40" height="69" patternUnits="userSpaceOnUse">
            <path d="M20 0 L40 11.5 L40 34.5 L20 46 L0 34.5 L0 11.5 Z M20 46 L20 69" />
          </pattern>
        </defs>
        <rect className="mm-hex-grid" width="1600" height="900" fill="url(#mm-hex)" />
        {TERRITORIES.map((territory) => (
          <path key={territory.key} d={territory.d} className={`mm-territory mm-territory-${territory.key}`} />
        ))}
        <path className="mm-front" d="M600 360 L760 390 L980 400 L1150 320" />
        {CITIES.map(([x, y]) => <circle key={`${x}-${y}`} className="mm-city" cx={x} cy={y} r="5" />)}
      </svg>
      <div className="mm-vignette" />
    </div>
  );
}

export default MenuBackdrop;
