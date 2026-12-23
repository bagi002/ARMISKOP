import { countNoun, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti o vladama: mandatar sa sastavom vlade, promene ministara, odlazak premijera (REQ-SW-316).
const ministerTitle = (entry) => entry.label.replace(/^Ministarstvo /, 'ministar ');

function profile(entry) {
  const perk = entry.perk ? `, osobina ${entry.perk} (nivo ${entry.perkLevel})` : '';
  return `inženjer nivoa ${entry.level}${perk}`;
}

function replaced(entry) {
  return entry.previousName ? `, umjesto: ${entry.previousName}` : '';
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
      title: `${p.premier.name} preuzima vladu države ${p.state.name}`,
      body: `Novi mandatar je ${p.premier.name} (${profile(p.premier)})${replaced(p.premier)}. Popunjena su ${filledCount(p)} od ${p.cabinet.length} ministarskih mjesta.`,
      cabinet: cabinetList(p)
    }),
    (p) => ({
      title: `${p.state.name} dobija novog mandatara`,
      body: `Na čelo vlade dolazi ${p.premier.name}${replaced(p.premier)}. U sastavu kabineta je ${countNoun(filledCount(p), 'ministar', 'ministra', 'ministara')}.`,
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
    (p) => ({ title: `${p.state.name} ostaje bez premijera`, body: `${p.premier.name} više nije premijer; mjesto mandatara je upražnjeno.` }),
    (p) => ({ title: `Odlazak premijera: ${p.state.name}`, body: `Premijer ${p.premier.name} napušta funkciju, a novi mandatar još nije izabran.` })
  ],
  ministers_changed: [
    (p) => (p.appointed.length === 1 && !p.dismissed.length
      ? {
        title: `${p.state.name}: ${p.appointed[0].name} - novi ${ministerTitle(p.appointed[0])}`,
        body: `Na čelo resora dolazi ${p.appointed[0].name} (${profile(p.appointed[0])})${replaced(p.appointed[0])}.`
      }
      : {
        title: `${p.state.name}: promjene u vladi`,
        body: `${p.appointed.length ? `Nova imenovanja: ${listNames(p.appointed)}.` : ''}${p.dismissed.length ? ` Iz vlade odlaze: ${listNames(p.dismissed)}.` : ''}`.trim(),
        details: [...p.appointed.map(ministerChangeLine), ...p.dismissed.map(dismissedLine)]
      }),
    (p) => ({
      title: `Rekonstrukcija vlade države ${p.state.name}`,
      body: `Vlada je promijenila ${countNoun(p.appointed.length + p.dismissed.length, 'funkciju', 'funkcije', 'funkcija')}.`,
      details: [...p.appointed.map(ministerChangeLine), ...p.dismissed.map(dismissedLine)]
    })
  ]
};

function governmentEventLinks(type, p) {
  return stateLink(p.state);
}

export { governmentEventLinks, governmentTemplates };
