import { planTerritorialRegroup } from '../../../shared/military/territorialRegroupPlanner.js';
import { planThoroughRegroup } from '../../../shared/military/thoroughRegroupPlanner.js';
import { buildRegroupInput } from './armyRegroupUi.js';
import { compareLayouts, countFar } from './armyLayoutUi.js';
import { planArmyRelocation } from './armyRelocationUi.js';

// Tri načina reorganizacije (REQ-SW-1376), svaki sa ishodom prije primjene.
const REORGANIZATION_MODES = Object.freeze([
  { key: 'light', label: 'Male izmjene', hint: 'Samo jedinice koje očigledno pripadaju drugoj formaciji. Ostaju u svom gradu.' },
  { key: 'full', label: 'Novi sastav', hint: 'Sve jedinice se iznova dijele po blizini. Ostaju u svom gradu, mijenja se samo pripadnost.' },
  { key: 'relocate', label: 'Premještanje', hint: 'Sastav ostaje isti, a daleke jedinice idu u slobodan grad blizu svoje formacije.' }
]);

const changeOf = (moves) => ({
  assign: new Map(moves.filter((move) => move.toId).map((move) => [move.memberId, move.toId])),
  points: new Map(moves.filter((move) => move.point).map((move) => [move.memberId, { x: move.point.x, y: move.point.y }]))
});

function buildModeMoves({ index, positions, levelKey, memberIds, relocation }) {
  const input = positions ? buildRegroupInput(index, positions, levelKey) : { formations: [], members: [] };
  const inView = (moves) => moves.filter((move) => memberIds.has(move.memberId));
  return {
    light: inView(planTerritorialRegroup(input.members, input.formations).moves),
    full: inView(planThoroughRegroup(input.members, input.formations).moves),
    relocate: levelKey === 'units' ? planArmyRelocation(relocation) : []
  };
}

// Svaki način: spisak izmjena i koliko jedinica poslije njega ostaje daleko od svoje formacije.
function describeModes({ rows, members, moves }) {
  return REORGANIZATION_MODES.map((mode) => {
    const { before, after } = compareLayouts(rows, members, changeOf(moves[mode.key]));
    return { ...mode, moves: moves[mode.key], farBefore: countFar(before), farAfter: countFar(after) };
  });
}

const findMember = (layout, id) => {
  const formation = layout.find((entry) => entry.members.some((member) => member.id === id));
  return { ...formation.members.find((member) => member.id === id), formation };
};

// Stavke izabranog načina i stanje poslije prihvaćenih. Skinuta stavka pokazuje šta bi donijela uz ostale.
function describeMoves({ rows, members, moves, acceptedIds }) {
  const accepted = moves.filter((move) => acceptedIds.has(move.memberId));
  const preview = compareLayouts(rows, members, changeOf(accepted));
  return {
    ...preview,
    moves: moves.map((move) => {
      const { after: layout } = acceptedIds.has(move.memberId) ? preview : compareLayouts(rows, members, changeOf([...accepted, move]));
      const [before, after] = [findMember(preview.before, move.memberId), findMember(layout, move.memberId)];
      return {
        ...move, name: before.name, from: { x: before.x, y: before.y }, to: move.point ?? after.formation.center,
        fromName: before.formation.name, toName: after.formation.name, color: after.formation.color, kmBefore: before.km, kmAfter: after.km
      };
    })
  };
}

export { REORGANIZATION_MODES, buildModeMoves, describeModes, describeMoves };
