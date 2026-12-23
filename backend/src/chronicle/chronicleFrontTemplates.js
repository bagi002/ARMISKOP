import { countNoun, formatNumber } from './chronicleFormat.js';

// Tekst izvestaja sa bojista i pregleda stanja u ratu (REQ-SW-243).
function lossText(name, losses) {
  return `${name} ${countNoun(losses.units, 'jedinica', 'jedinice', 'jedinica')} (${countNoun(losses.points, 'poen', 'poena', 'poena')})`;
}

function topWeapons(name, losses) {
  if (!losses.top.length) return null;
  return `Najviše izgubljeno (${name}): ${losses.top.map((weapon) => `${weapon.name} x${formatNumber(weapon.units)}`).join(', ')}`;
}

function airSentence(p) {
  const { attacker, defender } = p.air;
  if (!attacker && !defender) return '';
  if (attacker > defender * 1.5) return ` Napadač ima prevlast u vazduhu (${formatNumber(attacker)} : ${formatNumber(defender)} poena).`;
  if (defender > attacker * 1.5) return ` Branilac ima prevlast u vazduhu (${formatNumber(defender)} : ${formatNumber(attacker)} poena).`;
  return ` Vazdušne snage su ujednačene (${formatNumber(attacker)} : ${formatNumber(defender)} poena).`;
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

// Bitka je dodir jedinica: front se ne pomera u bitci, pa naslov govori o gubicima i odnosu snaga.
function battleTitle(p, variant) {
  const name = variant % 2 === 0 ? p.battleName : `Borba kod "${p.battleName}"`;
  const a = p.losses.attacker.points;
  const d = p.losses.defender.points;
  if (!p.losses.attacker.units && !p.losses.defender.units) return `${name}: bez gubitaka`;
  if (a === d) return `${name}: izjednačeni gubici`;
  return a < d
    ? `${name}: napadač ${p.attacker.name} nanosi veće gubitke`
    : `${name}: branilac ${p.defender.name} nanosi veće gubitke`;
}

function battleReportBody(p, variant = 0) {
  const { attacker, defender } = p.losses;
  return {
    body: `${BATTLE_INTROS[variant % BATTLE_INTROS.length](p)} ${airSentence(p)}`.trim() + ' '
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
  const assessment = p.leader
    ? `Ocjena: u prednosti je ${sideName(p, p.leader)} (teritorija, pa gubici).`
    : 'Ocjena: nijedna strana nema jasnu prednost.';
  return {
    body: `Rat traje ${countNoun(p.duration, 'potez', 'poteza', 'poteza')}. `
      + `Ovog poteza borbe su vođene u ${countNoun(p.battlesThisTurn, 'bitci', 'bitke', 'bitaka')} `
      + `(aktivnih ${p.activeBattles}, završenih ${p.completedBattles}). `
      + `Gubici u potezu: ${lossText(p.sideA, p.lossesTurn.A)}, ${lossText(p.sideB, p.lossesTurn.B)}.`,
    details: [
      p.territory.A || p.territory.B
        ? `Teritorijalni bilans: ${p.sideA} +${formatNumber(p.territory.A)} km², ${p.sideB} +${formatNumber(p.territory.B)} km²`
        : null,
      `Gubici od početka rata: ${lossText(p.sideA, p.lossesTotal.A)}, ${lossText(p.sideB, p.lossesTotal.B)}`,
      assessment
    ].filter(Boolean)
  };
}

const frontTemplates = {
  battle_report: [0, 1, 2].map((variant) => (p) => ({ title: battleTitle(p, variant), ...battleReportBody(p, variant) })),
  war_report: [
    (p) => ({
      title: p.leader ? `Stanje u ratu ${p.warName}: ${sideName(p, p.leader)} u prednosti` : `Stanje u ratu ${p.warName}: izjednačeno`,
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
