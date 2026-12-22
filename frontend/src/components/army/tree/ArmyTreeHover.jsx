import ArmyNodeCategoryCounts from '../../ArmyNodeCategoryCounts';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { formatFillWithShortage } from '../../../utils/armyNodeFormationUi';
import { resolveCardFlag } from '../../../utils/armyTreeUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { resolveEliteLabel } from '../../../../../shared/weapons/unitElitePolicy.js';

const GAP_PX = 8;
const WIDTH_PX = 270;

function listDetails({ group, kind, range, city, distance, fill, missing, points, unitCount }) {
  const elite = Number(group.eliteLevel ?? 1);
  const direct = Number(group.directTotalWeaponCount ?? 0);
  return [
    kind === 'unit' ? null : ['Jedinica', formatRoundedNumber(unitCount)],
    ['Popuna', fill === null ? '—' : formatFillWithShortage(fill, missing)],
    ['Fali', `${formatRoundedNumber(missing)} kom`],
    ['Naoružanje', `${formatRoundedNumber(group.totalWeaponCount ?? 0)} kom`],
    kind !== 'unit' && direct > 0 ? ['Bez podređenih', `${formatRoundedNumber(direct)} kom`] : null,
    ['Poeni', formatRoundedNumber(points)],
    ['Ljudi', formatRoundedNumber(group.totalPersonnel ?? group.personnel ?? 0)],
    kind === 'branch' ? null : ['Grad', city || '—'],
    kind === 'unit' && distance !== null ? ['Do formacije', formatKm(distance)] : null,
    kind === 'formation' && range !== null ? ['Raspon', formatKm(range)] : null,
    kind === 'unit' && elite > 1 ? ['Elitnost', resolveEliteLabel(elite)] : null,
    group.zone === 'formation' ? ['Sastav', 'Rezervni sastav'] : null
  ].filter(Boolean);
}

// Okvir uz karticu drži se ekrana: desno od kartice ili lijevo kada desno nema mjesta, a u donjoj polovini raste naviše.
function resolvePlace(box, { innerWidth, innerHeight }) {
  const left = box.right + GAP_PX + WIDTH_PX <= innerWidth ? box.right + GAP_PX : Math.max(GAP_PX, box.left - GAP_PX - WIDTH_PX);
  return box.top > innerHeight / 2 ? { left, bottom: Math.max(GAP_PX, innerHeight - box.bottom) } : { left, top: Math.max(GAP_PX, box.top) };
}

// Svi brojevi jedne kartice (REQ-SW-1370): pojave se kada pokazivač zastane na njoj, pa stablo ostaje čisto.
function ArmyTreeHover({ active, tree }) {
  const { row, box } = active;
  const flag = resolveCardFlag(row, { wornByGroup: tree.wornByGroup, order: tree.nodeById.get(row.id) });
  return (
    <aside className="ks-tree-hover" role="tooltip" style={{ width: WIDTH_PX, ...resolvePlace(box, globalThis) }}>
      <h3>{row.name}</h3>
      {flag ? <p>{flag.title}</p> : null}
      <dl>{listDetails(row).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <ArmyNodeCategoryCounts onlyPresent node={row.group} nodeKey={row.id} incoming={tree.incomingByNode?.get(row.id)} />
    </aside>
  );
}

export { resolvePlace };
export default ArmyTreeHover;
