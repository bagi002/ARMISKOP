import { peaceDetailLines } from './chroniclePeaceFormat.js';
import { battleLink, countNoun, formatNumber, stateLink, warLink } from './chronicleFormat.js';

// Sabloni vesti o primirju, ulasku i izlasku iz rata, godisnjicama rata i najkrvavijoj bitci (REQ-SW-281).
function years(value) {
  return countNoun(value, 'godinu', 'godine', 'godina');
}

function lossLine(label, losses) {
  const top = losses.top.map((weapon) => `${weapon.name} x${formatNumber(weapon.units)}`).join(', ');
  return `${label}: ${formatNumber(losses.points)} poena${top ? ` (${top})` : ''}`;
}

const diplomacyTemplates = {
  ceasefire: [
    (p) => ({
      title: `Primirje u ratu ${p.warName}`,
      body: `${p.sideA} i ${p.sideB} potpisali su "${p.agreementName}"${p.untilTurn !== null ? `; oružje cuti do poteza ${p.untilTurn}` : ''}.`,
      details: [...(p.months ? [`Trajanje: ${p.months} mjeseci`] : []), ...peaceDetailLines(p)]
    }),
    (p) => ({
      title: `Prekid vatre: ${p.sideA} - ${p.sideB}`,
      body: `Strane su se dogovorile o prekidu vatre${p.months ? ` na ${p.months} mjeseci` : ''}. Nove bitke nisu dozvoljene dok primirje traje.`,
      details: peaceDetailLines(p)
    })
  ],
  ceasefire_end: [
    (p) => ({ title: `Isteklo primirje u ratu ${p.warName}`, body: `Prekid vatre "${p.agreementName}" je istekao; ${p.sideA} i ${p.sideB} ponovo mogu u bitku.` }),
    (p) => ({ title: `Kraj primirja: ${p.sideA} - ${p.sideB}`, body: `Rat "${p.warName}" nije završen, a primirje više ne važi. Front je ponovo otvoren.` })
  ],
  war_joined: [
    (p) => ({ title: `${p.state.name} ulazi u rat ${p.warName}`, body: `${p.state.name} se pridružuje strani ${p.sideName} protiv strane ${p.enemyName}.` }),
    (p) => ({ title: `Rat se širi: ${p.state.name}`, body: `Novi učesnik u ratu "${p.warName}": ${p.state.name} staje uz ${p.sideName}.` })
  ],
  war_exit: [
    (p) => ({ title: `${p.state.name} izlazi iz rata ${p.warName}`, body: `${p.state.name} više ne ratuje na strani ${p.sideName}; rat se nastavlja bez nje.` }),
    (p) => ({ title: `${p.sideName} gubi saveznika`, body: `${p.state.name} je napustila rat "${p.warName}" protiv strane ${p.enemyName}.` })
  ],
  war_anniversary: [
    (p) => ({ title: `${countNoun(p.years, 'godina', 'godine', 'godina')} rata: ${p.warName}`, body: `${p.sideA} i ${p.sideB} ratuju već ${years(p.years)}, a kraj se ne nazire.` }),
    (p) => ({ title: `Godišnjica rata ${p.warName}`, body: `Prošla je ${p.years === 1 ? 'prva godina' : `${p.years}. godina`} sukoba između strana ${p.sideA} i ${p.sideB}.` })
  ],
  bloodiest_battle: [
    (p) => ({
      title: `Najkrvavija bitka poteza: ${p.battleName}`,
      body: `Od ${countNoun(p.battles, 'bitke', 'bitke', 'bitaka')} u ovom potezu najviše je izgubljeno kod "${p.battleName}" (${formatNumber(p.totalPoints)} poena).`,
      details: [lossLine(p.attacker.name, p.losses.attacker), lossLine(p.defender.name, p.losses.defender)]
    }),
    (p) => ({
      title: `Pakao kod ${p.battleName}`,
      body: `${p.attacker.name} i ${p.defender.name} izgubili su ukupno ${formatNumber(p.totalPoints)} poena vojne moći u jednom potezu.`,
      details: [lossLine(p.attacker.name, p.losses.attacker), lossLine(p.defender.name, p.losses.defender)]
    })
  ]
};

function diplomacyEventLinks(type, p) {
  if (type === 'bloodiest_battle') return [...battleLink(p.battleId, p.warId, p.battleName), ...stateLink(p.attacker), ...stateLink(p.defender)];
  if (type === 'war_joined' || type === 'war_exit') return [...stateLink(p.state), ...warLink(p.warId, p.warName)];
  return warLink(p.warId, p.warName);
}

export { diplomacyEventLinks, diplomacyTemplates };
