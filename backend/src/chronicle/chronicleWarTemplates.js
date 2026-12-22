import { peaceDetailLines, peaceSummary, turnsText } from './chroniclePeaceFormat.js';
import { battleLink, cityLink, formatNumber, listNames, stateLink, warLink } from './chronicleFormat.js';

// Sabloni vesti o ratovima, bitkama, miru i ustancima (REQ-SW-241). Svaki tip ima vise varijanti.
const WAR_END_REASONS = {
  side_destroyed: 'jedna strana je unistena',
  mutual_destruction: 'obe strane su iscrpljene do kraja',
  territory_lost: 'jedna strana je izgubila svu teritoriju'
};

const BATTLE_OUTCOMES = { attacker_gain: 'napadac', defender_gain: 'branilac', attacker_won: 'napadac', defender_won: 'branilac' };

// Odredbe mira (nacelo, teritorija, reparacije, obaveze, trajanje i gubici) idu u detalje vesti (REQ-SW-921).
function withTerms(p, story) {
  const details = peaceDetailLines(p);
  if (!details.length) return story;
  return { ...story, body: `${story.body}${peaceSummary(p)}`, details };
}

// Sastav strana, trajanje i gubici (REQ-SW-922); prikazuje se samo ono sto je poznato.
function warSideLines(p) {
  return ['A', 'B'].map((side) => {
    const names = p.participants?.[side] ?? [];
    const sideName = side === 'A' ? p.sideA : p.sideB;
    // Strana sa samo jednim, istoimenim ucesnikom ne nosi novu informaciju.
    if (!names.length || (names.length === 1 && names[0] === sideName)) return null;
    return `Na strani ${sideName}: ${names.join(', ')}`;
  }).filter(Boolean);
}

function warEndDetails(p) {
  return [
    ...(p.warTurns > 0 ? [`Rat je trajao ${turnsText(p.warTurns)}`] : []),
    ...(p.losses && (p.losses.A || p.losses.B) ? [`Gubici u ratu: ${p.sideA} ${formatNumber(p.losses.A)}, ${p.sideB} ${formatNumber(p.losses.B)} jedinica`] : []),
    ...warSideLines(p)
  ];
}

function withDetails(story, details) {
  return details.length ? { ...story, details } : story;
}

function uprisingDetails(p) {
  const cities = (p.cities ?? []).filter((city) => city?.name);
  return [
    ...(cities.length ? [`Oslobodjeni gradovi: ${listNames(cities)}`] : []),
    ...(p.cells ? [`Obuhvaceno polja: ${formatNumber(p.cells)}`] : []),
    ...(p.warName ? [`Rat: ${p.warName}`] : [])
  ];
}

const warTemplates = {
  war_start: [
    (p) => withDetails({ title: `Izbio rat: ${p.warName}`, body: `${p.sideA} i ${p.sideB} su od ovog poteza u ratu.` }, warSideLines(p)),
    (p) => withDetails({ title: `${p.sideA} protiv ${p.sideB}`, body: `Objavljen je rat "${p.warName}". Diplomatija je zakazala.` }, warSideLines(p)),
    (p) => withDetails({ title: `Novi sukob: ${p.warName}`, body: `Zavrseno je primirje izmedju strana ${p.sideA} i ${p.sideB}; pocinju borbe.` }, warSideLines(p))
  ],
  war_end: [
    (p) => withDetails({ title: `Kraj rata: ${p.warName}`, body: `Rat izmedju strana ${p.sideA} i ${p.sideB} je zavrsen: ${WAR_END_REASONS[p.reason] ?? 'sukob je okoncan'}.` }, warEndDetails(p)),
    (p) => withDetails({ title: `${p.warName} je zavrsen`, body: `Oruzje je utihnulo; ${WAR_END_REASONS[p.reason] ?? 'sukob je okoncan'}.${p.warTurns > 0 ? ` Rat je trajao ${turnsText(p.warTurns)}.` : ''}` }, warEndDetails(p))
  ],
  peace: [
    (p) => withTerms(p, p.endedWar
      ? { title: `Mir potpisan: ${p.warName}`, body: `Sporazum "${p.agreementName}" okoncao je rat izmedju strana ${p.sideA} i ${p.sideB}.` }
      : { title: `Delimicni mir u ratu ${p.warName}`, body: `Potpisan je sporazum "${p.agreementName}", ali rat se nastavlja.` }),
    (p) => withTerms(p, p.endedWar
      ? { title: `${p.sideA} i ${p.sideB} sklopili mir`, body: `Sporazumom "${p.agreementName}" rat "${p.warName}" je zvanicno zavrsen.` }
      : { title: `Sporazum usred rata`, body: `"${p.agreementName}" je potpisan u ratu "${p.warName}"; borbe na ostalim frontovima traju.` })
  ],
  battle_end: [
    (p) => ({
      title: `Zavrsena bitka: ${p.battleName}`,
      body: p.withdrawal
        ? `Bitka izmedju strana ${p.attacker.name} i ${p.defender.name} je zatvorena povlacenjem trece drzave iz rata.`
        : p.settled
        ? `Bitka izmedju strana ${p.attacker.name} i ${p.defender.name} je zatvorena zavrsetkom rata ili mirom.`
        : `${BATTLE_OUTCOMES[p.outcome] ? `Prevagu je odneo ${BATTLE_OUTCOMES[p.outcome]}` : 'Nijedna strana nije odnela prevagu'}${p.territory > 0 ? `; promenilo je vlasnika ${formatNumber(p.territory)} km² teritorije` : ''}.`
    }),
    (p) => ({
      title: `${p.attacker.name} - ${p.defender.name}: kraj bitke`,
      body: p.withdrawal ? `Bitka "${p.battleName}" je okoncana povlacenjem trece drzave iz rata.`
        : p.settled ? `Bitka "${p.battleName}" je okoncana diplomatski.` : `Bitka "${p.battleName}" je zavrsena${p.territory > 0 ? ` uz pomeranje granice za ${formatNumber(p.territory)} km²` : ' bez promene granica'}.`
    })
  ],
  uprising: [
    (p) => withDetails({ title: `Ustanak protiv okupatora`, body: `Vlada ${p.state.name} podigla je ustanak protiv drzave ${p.target.name} (${p.cells} polja).` }, uprisingDetails(p)),
    (p) => withDetails({ title: `${p.state.name} se vraca u borbu`, body: `Ustanak na ${p.cells} polja pod okupacijom drzave ${p.target.name} pokrenuo je novi rat.` }, uprisingDetails(p))
  ],
  city_occupied: [
    (p) => ({ title: `${p.state.name} zauzela ${listNames(p.cities)}`, body: `Gradovi drzave ${p.other.name} su pod okupacijom: ${listNames(p.cities)}.` }),
    (p) => ({ title: `Pad grada: ${listNames(p.cities)}`, body: `Snage drzave ${p.state.name} usle su u ${listNames(p.cities)}.` })
  ],
  city_liberated: [
    (p) => ({ title: `Oslobodjeno: ${listNames(p.cities)}`, body: `Drzava ${p.state.name} vratila je kontrolu nad gradovima: ${listNames(p.cities)}.` }),
    (p) => ({ title: `${p.state.name} slavi oslobodjenje`, body: `Okupacija drzave ${p.other.name} je zavrsena u gradovima ${listNames(p.cities)}.` })
  ]
};

function warEventLinks(type, p) {
  if (type === 'battle_end' || type === 'battle_report') return [...battleLink(p.battleId, p.warId, p.battleName), ...stateLink(p.attacker), ...stateLink(p.defender)];
  if (type === 'uprising') return [...stateLink(p.state), ...stateLink(p.target)];
  if (type === 'city_occupied' || type === 'city_liberated') return [...stateLink(p.state), ...stateLink(p.other), ...p.cities.flatMap(cityLink)];
  return warLink(p.warId, p.warName);
}

export { warEventLinks, warTemplates };
