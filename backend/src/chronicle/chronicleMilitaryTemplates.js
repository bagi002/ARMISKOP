import { armyCategoryLabelByValue } from '../models/armyWeaponStackModel.js';
import { countNoun, formatNumber, signed, stateLink } from './chronicleFormat.js';

// Sabloni vojnih vesti: arsenal, vojske, lideri kategorija (REQ-SW-277) i aktivirane jedinice (REQ-SW-302).
function label(category) {
  return armyCategoryLabelByValue[category] ?? category;
}

function moveLines(moves) {
  return moves.map((move) => `${label(move.category)}: ${formatNumber(move.before)} → ${formatNumber(move.after)} (${signed(move.delta)})`);
}

function moveNames(moves) {
  const names = moves.map((move) => label(move.category).toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} i ${names[names.length - 1]}` : names[0];
}

function firstTime(moves) {
  return moves.filter((move) => move.before === 0);
}

function unitCount(value) {
  return countNoun(value, 'jedinicu', 'jedinice', 'jedinica');
}

function unitLines(p) {
  const lines = p.units.map((unit) => `${unit.name} (${unit.army.name})`);
  return p.count > p.units.length ? [...lines, `... i još ${p.count - p.units.length}`] : lines;
}

function armyCount(value) {
  return countNoun(value, 'vojsku', 'vojske', 'vojski');
}

const militaryTemplates = {
  arsenal_buildup: [
    (p) => ({
      title: firstTime(p.moves).length ? `${p.state.name} dobija prve: ${moveNames(firstTime(p.moves))}` : `${p.state.name} pojačava ${moveNames(p.moves)}`,
      body: `Vojska države ${p.state.name} je za tri mjeseca znatno uvećala arsenal (${moveNames(p.moves)}).`,
      details: moveLines(p.moves)
    }),
    (p) => ({
      title: `Naoružavanje: ${p.state.name}`,
      body: `Nove isporuke stižu u jedinice: ${moveNames(p.moves)}.`,
      details: moveLines(p.moves)
    })
  ],
  arsenal_losses: [
    (p) => ({
      title: `${p.state.name} gubi ${moveNames(p.moves)}`,
      body: `Arsenal države ${p.state.name} se osjetno smanjio, bilo u borbama, prodaji ili rashodovanju.`,
      details: moveLines(p.moves)
    }),
    (p) => ({
      title: `Prorijeđene jedinice: ${p.state.name}`,
      body: `Smanjen je broj jedinica u rodovima: ${moveNames(p.moves)}.`,
      details: moveLines(p.moves)
    })
  ],
  army_formed: [
    (p) => ({ title: `${p.state.name} formira novu vojsku`, body: `Država sada ima ${armyCount(p.value)} (bilo ${p.previous}).` }),
    (p) => ({ title: `Nova komanda: ${p.state.name}`, body: `Generalstab je osnovao ${p.delta > 1 ? `${p.delta} nove vojske` : 'novu vojsku'}; ukupno ${armyCount(p.value)}.` })
  ],
  army_disbanded: [
    (p) => ({ title: `${p.state.name} rasformira vojsku`, body: `Broj vojski je pao sa ${p.previous} na ${p.value}.` }),
    (p) => ({ title: `Reorganizacija: ${p.state.name}`, body: `Komanda je ugašena ili spojena; država sada ima ${armyCount(p.value)}.` })
  ],
  units_activated: [
    (p) => ({
      title: `${p.state.name} vraća jedinice u aktivni sastav`,
      body: `Iz rezervnog sastava u aktivni sastav prešlo je ${unitCount(p.count)}; spremne su za borbu.`,
      details: unitLines(p)
    }),
    (p) => ({
      title: `Aktivirane jedinice: ${p.state.name}`,
      body: `Generalstab je aktivirao ${unitCount(p.count)} iz rezervnog sastava.`,
      details: unitLines(p)
    })
  ],
  category_leader: [
    (p) => ({
      title: `${p.state.name} ima najjače snage: ${label(p.category).toLowerCase()}`,
      body: `${p.state.name} je pretekla državu ${p.previous.name} po snazi roda "${label(p.category)}".`,
      details: [`Komada: ${formatNumber(p.quantity)}`, `Poeni: ${formatNumber(p.points)}`]
    }),
    (p) => ({
      title: `Novi vođa u rodu "${label(p.category)}": ${p.state.name}`,
      body: `Dosadašnji prvak ${p.previous.name} je izgubio prvo mjesto (${formatNumber(p.quantity)} komada kod novog lidera).`
    })
  ]
};

function militaryEventLinks(type, p) {
  if (type === 'category_leader') return [...stateLink(p.state), ...stateLink(p.previous)];
  if (type === 'units_activated') {
    const armies = [...new Map(p.units.map((unit) => [unit.army.id, unit.army])).values()];
    return [...stateLink(p.state), ...armies.map((army) => ({ kind: 'army', id: Number(army.id), label: army.name }))];
  }
  return stateLink(p.state);
}

export { militaryEventLinks, militaryTemplates };
