import { useState } from 'react';
import { buildRelationChart } from '../../../utils/foreignStateUi';
import { signedRelation } from '../../../utils/relationsDeskUi';
import { DossierSection } from '../../komanda';

const WIDTH = 520;
const HEIGHT = 116;

// Odnos na kraju svakog poteza (REQ-SW-1391). Potezi prije uvođenja zapisa nisu zabilježeni, pa se ne crtaju.
function RelationHistoryChart({ history }) {
  const [active, setActive] = useState(null);
  const chart = buildRelationChart(history, WIDTH, HEIGHT);
  if (!chart) {
    return <DossierSection title="Odnos kroz poteze"><p className="ks-tone-quiet">Grafikon počinje poslije ovog poteza. Raniji potezi nisu zabilježeni.</p></DossierSection>;
  }
  const { points, zero } = chart;
  const first = points[0];
  const last = points[points.length - 1];
  const shown = points[active] ?? last;
  const step = points[1].x - first.x;
  return (
    <DossierSection title="Odnos kroz poteze">
      <figure className="ks-relation-chart">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" onMouseLeave={() => setActive(null)}
          aria-label={`Odnos od poteza ${first.turnNumber} (${signedRelation(first.value)}) do poteza ${last.turnNumber} (${signedRelation(last.value)}).`}>
          <line className="is-zero" x1="0" x2={WIDTH} y1={zero} y2={zero} />
          <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
          {active === null ? null : <line className="is-cursor" x1={shown.x} x2={shown.x} y1="0" y2={HEIGHT} />}
          <circle cx={shown.x} cy={shown.y} r="4.5" />
          {points.map((point, index) => <rect key={point.turnNumber} x={point.x - step / 2} y="0" width={step} height={HEIGHT} onMouseEnter={() => setActive(index)} />)}
        </svg>
        <figcaption><span>potez {first.turnNumber}</span><b>{active === null ? 'sada' : `potez ${shown.turnNumber}`}: {signedRelation(shown.value)}</b><span>potez {last.turnNumber}</span></figcaption>
      </figure>
    </DossierSection>
  );
}

export default RelationHistoryChart;
