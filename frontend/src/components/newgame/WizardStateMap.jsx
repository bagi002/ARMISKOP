import { layoutKey } from '../../../../shared/map/layoutEntries.js';

// Okvir oko samog kopna: radni okvir rasporeda ima široke margine, a karta ovdje treba da popuni ploču.
function resolveLandBox(paths) {
  const numbers = (Object.values(paths).join(' ').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  numbers.forEach((value, index) => {
    const axis = index % 2;
    box[axis] = Math.min(box[axis], value);
    box[axis + 2] = Math.max(box[axis + 2], value);
  });
  return { x: box[0] - 2, y: box[1] - 2, width: box[2] - box[0] + 4, height: box[3] - box[1] + 4 };
}

const isChosen = (slot, key) => Boolean(slot) && (slot.key === key || (slot.kind === 'confederation' && key.startsWith(`${layoutKey(slot.stateIndex)}m`)));

// Karta scenarija za izbor države (REQ-SW-1438): klik na teritoriju bira državu. Isti izbor imaju dugmad ispod karte,
// pa tastatura i čitač ekrana ne zavise od karte.
function WizardStateMap({ preview, layout, failed, slots, chosen, onPick }) {
  if (failed) return <p className="ng-map-empty" role="status">Karta nije dostupna. Izaberi državu sa spiska.</p>;
  if (!layout) return <p className="ng-map-empty" role="status">Crtanje karte…</p>;
  const { x, y, width, height } = resolveLandBox(layout.paths);
  const nameOf = (key) => slots.find((slot) => slot.key === key)?.label ?? '';
  const size = Math.max(width / 1.75, height) / 47;
  return (
    <svg className="ng-state-map" viewBox={`${x} ${y} ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="Karta scenarija">
      {Object.entries(layout.paths).map(([key, path]) => (
        <path key={key} d={path} fill={preview.colors[key]} className={isChosen(chosen, key) ? 'is-chosen' : ''} data-territory={key} onClick={() => onPick(key)}>
          <title>{nameOf(key)}</title>
        </path>
      ))}
      {layout.silhouette ? <path className="ng-state-map-coast" d={layout.silhouette} /> : null}
      <g className="ng-state-map-names" fontSize={size} aria-hidden="true">
        {Object.entries(layout.labels ?? {}).map(([key, label]) => <text key={key} x={label.x} y={label.y}>{nameOf(key)}</text>)}
      </g>
    </svg>
  );
}

export default WizardStateMap;
