import { countNoun, formatNumber, formatPercent } from './chronicleFormat.js';

// Tekst izvestaja sa bojista i pregleda stanja u ratu (REQ-SW-243).
function lossText(name, losses) {
  return `${name} ${countNoun(losses.units, 'jedinica', 'jedinice', 'jedinica')} (${countNoun(losses.points, 'poen', 'poena', 'poena')})`;
}

function topWeapons(name, losses) {
  if (!losses.top.length) return null;
  return `Najvise izgubljeno (${name}): ${losses.top.map((weapon) => `${weapon.name} x${formatNumber(weapon.units)}`).join(', ')}`;
}

function frontSentence(p) {
  if (p.shift > 0) return `Napadac ${p.attacker.name} napredovao je ${formatNumber(p.shift)} km2.`;
  if (p.shift < 0) return `Branilac ${p.defender.name} potisnuo je napadaca za ${formatNumber(-p.shift)} km2.`;
  return 'Front se nije pomerio.';
}

function positionSentence(p) {
  if (p.position > 0) {
    return `Napadac drzi ${formatNumber(p.position)} km2, ${formatPercent(p.targetPercent)} ciljane teritorije (${formatNumber(p.target)} km2).`;
  }
  if (p.position < 0) {
    return `Branilac je prodro ${formatNumber(-p.position)} km2 u zaledje napadaca (${formatPercent(p.backlinePercent)} od ${formatNumber(p.backline)} km2).`;
  }
  return 'Front stoji na pocetnoj liniji.';
}

function airSentence(p) {
  const { attacker, defender } = p.air;
  if (!attacker && !defender) return '';
  if (attacker > defender * 1.5) return ` Napadac ima prevlast u vazduhu (${formatNumber(attacker)} : ${formatNumber(defender)} poena).`;
  if (defender > attacker * 1.5) return ` Branilac ima prevlast u vazduhu (${formatNumber(defender)} : ${formatNumber(attacker)} poena).`;
  return ` Vazdusne snage su ujednacene (${formatNumber(attacker)} : ${formatNumber(defender)} poena).`;
}

function lossesSentence(attacker, defender, a, d) {
  if (!a.units && !d.units) return 'Nijedna strana nije imala gubitke.';
  return `Gubici: ${lossText(attacker, a)}, ${lossText(defender, d)}.`;
}

const BATTLE_INTROS = [
  (p) => `${p.attacker.name} i ${p.defender.name} vodili su ${p.roundNumber}. krug bitke "${p.battleName}".`,
  (p) => `Na bojistu "${p.battleName}" (${p.warName}) odigran je ${p.roundNumber}. krug.`,
  (p) => `Borbe kod "${p.battleName}" nastavljene su ${p.roundNumber}. krugom.`
];

function battleTitle(p, variant) {
  const name = variant % 2 === 0 ? p.battleName : `Front kod "${p.battleName}"`;
  if (p.shift > 0) return `${name}: napadac napreduje ${formatNumber(p.shift)} km2`;
  if (p.shift < 0) return `${name}: branilac vraca ${formatNumber(-p.shift)} km2`;
  return `${name}: front miruje`;
}

function battleReportBody(p, variant = 0) {
  const { attacker, defender } = p.losses;
  return {
    body: `${BATTLE_INTROS[variant % BATTLE_INTROS.length](p)} ${frontSentence(p)} ${positionSentence(p)}${airSentence(p)} `
      + lossesSentence(p.attacker.name, p.defender.name, attacker, defender),
    details: [
      `Kopnena snaga: ${p.attacker.name} ${formatNumber(p.ground.attacker)} : ${p.defender.name} ${formatNumber(p.ground.defender)} poena`,
      topWeapons(p.attacker.name, attacker),
      topWeapons(p.defender.name, defender)
    ].filter(Boolean)
  };
}

function sideName(p, side) {
  return side === 'A' ? p.sideA : p.sideB;
}

function warReportBody(p) {
  const momentum = p.momentum.side
    ? `Front se ukupno pomerio ${formatNumber(p.momentum.km2)} km2 u korist strane ${sideName(p, p.momentum.side)}.`
    : 'Ukupan pomeraj fronta u ovom potezu je nula.';
  const assessment = p.leader
    ? `Ocena: u prednosti je ${sideName(p, p.leader)} (teritorija, pa gubici).`
    : 'Ocena: nijedna strana nema jasnu prednost.';
  return {
    body: `Rat traje ${countNoun(p.duration, 'potez', 'poteza', 'poteza')}. `
      + `Ovog poteza borbe su vodjene u ${countNoun(p.battlesThisTurn, 'bitci', 'bitke', 'bitaka')} `
      + `(aktivnih ${p.activeBattles}, zavrsenih ${p.completedBattles}). ${momentum} `
      + `Gubici u potezu: ${lossText(p.sideA, p.lossesTurn.A)}, ${lossText(p.sideB, p.lossesTurn.B)}.`,
    details: [
      `Teritorijalni bilans: ${p.sideA} +${formatNumber(p.territory.A)} km2, ${p.sideB} +${formatNumber(p.territory.B)} km2`,
      `Gubici od pocetka rata: ${lossText(p.sideA, p.lossesTotal.A)}, ${lossText(p.sideB, p.lossesTotal.B)}`,
      assessment
    ]
  };
}

const frontTemplates = {
  battle_report: [0, 1, 2].map((variant) => (p) => ({ title: battleTitle(p, variant), ...battleReportBody(p, variant) })),
  war_report: [
    (p) => ({
      title: p.leader ? `Stanje u ratu ${p.warName}: ${sideName(p, p.leader)} u prednosti` : `Stanje u ratu ${p.warName}: izjednaceno`,
      ...warReportBody(p)
    }),
    (p) => ({ title: `${p.warName}: ${p.duration}. potez rata`, ...warReportBody(p) })
  ]
};

// Izvestaj pripojen vesti o zavrsetku bitke ili rata.
function renderAttachedReport(report) {
  if (report.type === 'battle_report') return battleReportBody(report.payload);
  if (report.type === 'war_report') return warReportBody(report.payload);
  return null;
}

export { frontTemplates, renderAttachedReport };
