import { ENGINEER_SKILLS } from '../../../shared/education/index.js';
import { cityLink, countNoun, listNames, stateLink } from './chronicleFormat.js';

// Sabloni vesti o univerzitetima i inzenjerima: najbolji diplomac, novi univerziteti, odliv mozgova, penzije.
const SKILL_LABELS = Object.fromEntries(ENGINEER_SKILLS.map((skill) => [skill.key, skill.label.toLowerCase()]));

function uniqueCities(universities) {
  return [...new Map(universities.map((university) => [university.city.id, university.city])).values()];
}

function engineerCount(value) {
  return countNoun(value, 'inženjer', 'inženjera', 'inženjera');
}

const educationTemplates = {
  engineer_best_graduate: [
    (p) => ({
      title: `Diplomac generacije: ${p.engineer.name}`,
      body: `${p.engineer.name} iz ustanove ${p.university} ima najviši početni nivo znanja među novim diplomcima (${p.engineer.level}).`,
      details: [`Oblast: ${SKILL_LABELS[p.engineer.skill] ?? 'inženjerstvo'}`]
    }),
    (p) => ({
      title: `${p.engineer.name} predvodi novu generaciju inženjera`,
      body: `Među novim diplomcima, najviši početni nivo znanja ima ${p.engineer.name} iz države ${p.state.name} (nivo ${p.engineer.level}).`,
      details: [`Univerzitet: ${p.university}`, `Oblast: ${SKILL_LABELS[p.engineer.skill] ?? 'inženjerstvo'}`]
    })
  ],
  university_founded: [
    (p) => ({
      title: p.universities.length > 1 ? `${p.state.name} otvara ${p.universities.length} univerziteta` : `Otvoren ${p.universities[0].name}`,
      body: `Nova mjesta za obrazovanje inženjera: ${listNames(uniqueCities(p.universities))}.`
    }),
    (p) => ({
      title: `Nova mjesta za studije u državi ${p.state.name}`,
      body: `Počele su s radom nove visokoškolske ustanove: ${listNames(p.universities)}.`
    })
  ],
  brain_drain: [
    (p) => ({
      title: `Odliv inženjera iz države ${p.state.name}`,
      body: `Broj inženjera koji su otišli u bogatije zemlje: ${p.emigrants}. U državi ih je ostalo ${p.remaining}.`
    }),
    (p) => ({
      title: `${engineerCount(p.emigrants)} manje u državi ${p.state.name}`,
      body: `Nakon iseljavanja u bogatije zemlje, u državi je ostalo ${p.remaining} inženjera.`
    })
  ]
};

function educationEventLinks(type, p) {
  if (type === 'engineer_best_graduate') {
    return [{ kind: 'engineer', id: p.engineer.id, label: p.engineer.name }, ...cityLink(p.city), ...stateLink(p.state)];
  }
  if (type === 'university_founded') return [...uniqueCities(p.universities).flatMap(cityLink), ...stateLink(p.state)];
  return [...stateLink(p.state), ...(p.state?.id ? [{ kind: 'engineers', id: p.state.id, label: 'Inženjeri' }] : [])];
}

export { educationEventLinks, educationTemplates };
