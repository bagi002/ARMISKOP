// Spisak numera (REQ-SW-1429). Nova numera: datoteka u `frontend/public/music/`, red ovdje i red u `public/music/LICENSE.md`.
// { id, title, author, license, file: '/music/ime.mp3', mood: 'peace' | 'war' }
// Dok je spisak prazan, muzike nema i Podešavanja ne prikazuju klizač „Muzika“. Izbor numera je odluka vlasnika (#1009).
const MUSIC_TRACKS = Object.freeze([]);

export { MUSIC_TRACKS };
