import { ENGINEER_SKILLS } from '../../../shared/education/index.js';
import { cityLink, countNoun, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti o univerzitetima i inzenjerima: najbolji diplomac, novi univerziteti, odliv mozgova, penzije.
const SKILL_LABELS = Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, skill.label.toLowerCase()]));

function uniqueCities(universities) {
  return [...new Map(universities.map((university) => [university.city.id, university.city])).values()];
}

function engineerCount(value) {
  return countNoun(value, 'inzenjer', 'inzenjera', 'inzenjera');
}

const educationTemplates = {
  engineer_best_graduate: [
    (p) => ({
      title: `Diplomac generacije: ${p.engineer.name}`,
      body: `${p.university} (${p.state.name}) izbacio je inzenjera nivoa ${p.engineer.level}, strucnjaka za ${SKILL_LABELS[p.engineer.skill] ?? p.engineer.skill}.`,
      details: [`Pocetni nivo: ${p.engineer.level}`, `Vestina: ${SKILL_LABELS[p.engineer.skill] ?? p.engineer.skill}`]
    }),
    (p) => ({
      title: `${p.state.name} slavi novog strucnjaka`,
      body: `${p.engineer.name} je diplomirao${p.city ? ` u gradu ${p.city.name}` : ''} sa nivoom ${p.engineer.level} - najbolje u ovom potezu.`
    })
  ],
  university_founded: [
    (p) => ({
      title: p.universities.length > 1 ? `${p.state.name} otvara ${p.universities.length} univerziteta` : `Otvoren ${p.universities[0].name}`,
      body: `Nova skola inzenjera u gradu ${listNames(uniqueCities(p.universities))}.`
    }),
    (p) => ({
      title: `${p.state.name} ulaze u znanje`,
      body: `Drzava je osnovala ${listNames(p.universities)}; prvi diplomci se ocekuju uskoro.`
    })
  ],
  brain_drain: [
    (p) => ({
      title: `Odliv mozgova: ${p.state.name}`,
      body: `Iz drzave je otislo ${engineerCount(p.emigrants)} u bogatije zemlje. Ostalo ih je ${p.remaining}.`
    }),
    (p) => ({
      title: `${p.state.name} gubi inzenjere`,
      body: `${engineerCount(p.emigrants)} potrazilo je bolji posao u inostranstvu; niska primanja teraju strucnjake.`
    })
  ]
};

function educationEventLinks(type, p) {
  if (type === 'engineer_best_graduate') {
    return [{ kind: 'engineer', id: p.engineer.id, label: p.engineer.name }, ...cityLink(p.city), ...stateLink(p.state)];
  }
  if (type === 'university_founded') return [...uniqueCities(p.universities).flatMap(cityLink), ...stateLink(p.state)];
  return [...stateLink(p.state), ...(p.state?.id ? [{ kind: 'engineers', id: p.state.id, label: 'Inzenjeri' }] : [])];
}

export { educationEventLinks, educationTemplates };
