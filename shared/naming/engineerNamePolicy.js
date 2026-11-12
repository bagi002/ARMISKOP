// Baza od 40 imena i 40 prezimena; svaki inzenjer dobija slucajno ime i slucajno prezime.
const ENGINEER_FIRST_NAMES = Object.freeze([
  'Marko', 'Nikola', 'Stefan', 'Luka', 'Lazar', 'Milan', 'Dragan', 'Nemanja', 'Aleksandar', 'Vuk',
  'Miloš', 'Dušan', 'Petar', 'Jovan', 'Filip', 'Bojan', 'Đorđe', 'Uroš', 'Ognjen', 'Vladimir',
  'Ana', 'Milica', 'Jelena', 'Marija', 'Jovana', 'Teodora', 'Ivana', 'Dragana', 'Sanja', 'Katarina',
  'Tamara', 'Nevena', 'Sara', 'Mina', 'Tijana', 'Bojana', 'Danica', 'Vesna', 'Isidora', 'Kristina'
]);

const ENGINEER_LAST_NAMES = Object.freeze([
  'Jovanović', 'Petrović', 'Nikolić', 'Marković', 'Đorđević', 'Stojanović', 'Ilić', 'Stanković',
  'Pavlović', 'Milošević', 'Popović', 'Đukić', 'Kostić', 'Lazić', 'Mitrović', 'Živković', 'Tomić',
  'Ranković', 'Vasić', 'Savić', 'Kovačević', 'Lukić', 'Radović', 'Obradović', 'Simić', 'Božić',
  'Milić', 'Filipović', 'Vuković', 'Antić', 'Todorović', 'Babić', 'Matić', 'Mladenović', 'Stevanović',
  'Janković', 'Ristić', 'Gajić', 'Perić', 'Zorić'
]);

// Predsjednica svake vlade (ili, bez premijera, najduze imenovana ministarka) zove se Niki (REQ-SW-457).
const GOVERNMENT_LEADER_FIRST_NAME = 'Niki';

function pickFrom(list, random) {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

// random: funkcija koja vraca broj u [0, 1) (deterministicki generator poteza).
function pickEngineerName(random) {
  return { firstName: pickFrom(ENGINEER_FIRST_NAMES, random), lastName: pickFrom(ENGINEER_LAST_NAMES, random) };
}

export { ENGINEER_FIRST_NAMES, ENGINEER_LAST_NAMES, GOVERNMENT_LEADER_FIRST_NAME, pickEngineerName };
