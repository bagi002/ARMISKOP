import { countNoun, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti o vladama: mandatar sa sastavom vlade, promene ministara, odlazak premijera (REQ-SW-316).
const ministerTitle = (entry) => entry.label.replace(/^Ministarstvo /, 'ministar ');

function profile(entry) {
  const perk = entry.perk ? `, perk ${entry.perk} (nivo ${entry.perkLevel})` : '';
  return `inzenjer nivoa ${entry.level}${perk}`;
}

function replaced(entry) {
  return entry.previousName ? `, umesto: ${entry.previousName}` : '';
}

// Ceo sastav vlade za prikaz u vesti: premijer pa ministarstva redom, sa oznakom novih imenovanja.
function cabinetList(p, newPremier = true) {
  return [
    { label: newPremier ? 'Premijer (mandatar)' : 'Premijer', name: p.premier?.name ?? null,
      profile: p.premier ? profile(p.premier) : null, isNew: newPremier },
    ...p.cabinet.map((entry) => ({ label: entry.label, name: entry.name, profile: entry.name ? profile(entry) : null, isNew: entry.isNew }))
  ];
}

function filledCount(p) {
  return p.cabinet.filter((entry) => entry.name).length;
}

function ministerChangeLine(entry) {
  return `${entry.label}: ${entry.name} (${profile(entry)})${replaced(entry)}`;
}

const dismissedLine = (entry) => `${entry.label}: odlazi ${entry.name}`;

const governmentTemplates = {
  government_formed: [
    (p) => ({
      title: `${p.premier.name} - novi mandatar u drzavi ${p.state.name}`,
      body: `Novi premijer i mandatar vlade drzave ${p.state.name} je ${p.premier.name} (${profile(p.premier)})${replaced(p.premier)}. U vladi je ${countNoun(filledCount(p), 'ministar', 'ministra', 'ministara')} od ${p.cabinet.length}.`,
      cabinet: cabinetList(p)
    }),
    (p) => ({
      title: `Nova vlada: ${p.state.name} dobija premijera`,
      body: `${p.premier.name} preuzima mesto premijera${replaced(p.premier)} i kao mandatar predvodi vladu sa ${countNoun(filledCount(p), 'ministrom', 'ministra', 'ministara')}.`,
      cabinet: cabinetList(p)
    })
  ],
  government_reshuffled: [
    (p) => ({
      title: `Rekonstrukcija vlade: ${p.state.name}`,
      body: `Novi ministri u vladi: ${p.cabinet.filter(({ isNew }) => isNew).map((entry) => `${entry.name} (${entry.label})`).join(', ')}.`,
      cabinet: cabinetList(p, false)
    })
  ],
  premier_dismissed: [
    (p) => ({ title: `${p.state.name} ostaje bez premijera`, body: `${p.premier.name} vise nije premijer; mesto mandatara je upraznjeno.` }),
    (p) => ({ title: `Odlazak premijera: ${p.state.name}`, body: `Premijer ${p.premier.name} napusta funkciju, a novi mandatar jos nije izabran.` })
  ],
  ministers_changed: [
    (p) => (p.appointed.length === 1 && !p.dismissed.length
      ? {
        title: `${p.state.name}: ${p.appointed[0].name} - novi ${ministerTitle(p.appointed[0])}`,
        body: `Na celo resora dolazi ${p.appointed[0].name} (${profile(p.appointed[0])})${replaced(p.appointed[0])}.`
      }
      : {
        title: `${p.state.name}: promene u vladi`,
        body: `${p.appointed.length ? `Nova imenovanja: ${listNames(p.appointed)}.` : ''}${p.dismissed.length ? ` Iz vlade odlaze: ${listNames(p.dismissed)}.` : ''}`.trim(),
        details: [...p.appointed.map(ministerChangeLine), ...p.dismissed.map(dismissedLine)]
      }),
    (p) => ({
      title: `Rekonstrukcija vlade drzave ${p.state.name}`,
      body: `Vlada je promenila ${countNoun(p.appointed.length + p.dismissed.length, 'funkciju', 'funkcije', 'funkcija')}.`,
      details: [...p.appointed.map(ministerChangeLine), ...p.dismissed.map(dismissedLine)]
    })
  ]
};

function governmentEventLinks(type, p) {
  return stateLink(p.state);
}

export { governmentEventLinks, governmentTemplates };
