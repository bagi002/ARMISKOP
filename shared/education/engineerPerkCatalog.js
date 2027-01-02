// Katalog perkova koje inženjer zarađuje radom i sam bira (REQ-SW-1650). Vladin perk (REQ-SW-309) je zaseban.
import { ENGINEER_SKILLS } from './engineerSkillPolicy.js';
import { FACTORY_TYPE } from './workplace/workplaceModel.js';

// Vrijednosti su vrste radnog mjesta iz workplaceModel.js (#1179); centar uvodi #1180, a kompaniju #1181.
const PERK_PLACES = Object.freeze({ factory: FACTORY_TYPE, center: 'science', company: 'development' });
const PERK_PLACE_LABELS = Object.freeze({
  [PERK_PLACES.factory]: 'fabrici', [PERK_PLACES.center]: 'naučnom centru', [PERK_PLACES.company]: 'razvojnoj kompaniji'
});
const PERK_CHOICE_LEVELS = Object.freeze([5, 8]);

// Perk sa diplome je vještina inženjera: isti ključ i iste formule kao do sada.
const DIPLOMA_PERK_LABELS = Object.freeze({
  rationalization: 'Racionalizator', productivity: 'Proizvođač', development: 'Razvojni', maintenance: 'Održavalac'
});

const DIPLOMA_PERKS = ENGINEER_SKILLS.map((skill) => Object.freeze({
  key: skill.key, label: DIPLOMA_PERK_LABELS[skill.key], place: PERK_PLACES.factory, diploma: true, effect: skill.effect
}));

const chosen = (key, label, place, effect) => Object.freeze({ key, label, place, diploma: false, effect });

const CHOICE_PERKS = Object.freeze([
  chosen('plantMaster', 'Majstor pogona', PERK_PLACES.factory, 'vještina ovog inženjera vrijedi 25 % više'),
  chosen('foreman', 'Poslovođa', PERK_PLACES.factory, 'ostali inženjeri u fabrici stiču 20 % više iskustva'),
  chosen('researcher', 'Istraživač', PERK_PLACES.center, '25 % više poena istraživanja'),
  chosen('mentor', 'Mentor', PERK_PLACES.center, 'diplomci tog univerziteta kreću sa 10 % više iskustva'),
  chosen('designer', 'Konstruktor', PERK_PLACES.company, '10 % više prihoda od ovog inženjera'),
  chosen('teamLead', 'Vođa tima', PERK_PLACES.company, '5 % više prihoda od ovog inženjera i još dvoje kolega')
]);

const ENGINEER_PERKS = Object.freeze([...DIPLOMA_PERKS, ...CHOICE_PERKS]);
const PERK_BY_KEY = new Map(ENGINEER_PERKS.map((perk) => [perk.key, perk]));

const findEngineerPerk = (key) => PERK_BY_KEY.get(key) ?? null;
const choicePerksForPlace = (place) => CHOICE_PERKS.filter((perk) => perk.place === place);

export {
  CHOICE_PERKS,
  DIPLOMA_PERKS,
  ENGINEER_PERKS,
  PERK_CHOICE_LEVELS,
  PERK_PLACES,
  PERK_PLACE_LABELS,
  choicePerksForPlace,
  findEngineerPerk
};
