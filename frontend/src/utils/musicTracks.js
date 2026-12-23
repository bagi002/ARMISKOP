// Spisak numera (REQ-SW-1429). Nova numera: datoteka u `frontend/public/music/`, red ovdje i red u `public/music/LICENSE.md`.
// { id, title, author, license, file: '/music/ime.mp3', mood: 'peace' | 'war' }. Prazan spisak: bez muzike i bez klizača.
const wildfire = (id, title, mood) => Object.freeze({ id, title, mood, author: 'Wildfire Games', license: 'CC BY-SA 3.0', file: `/music/${id}.mp3` });

const MUSIC_TRACKS = Object.freeze([
  wildfire('as-seasons-change', 'As Seasons Change', 'peace'),
  wildfire('waters-edge', "Water's Edge", 'peace'),
  wildfire('an-old-warhorse', 'An Old Warhorse Goes to Pasture', 'peace'),
  wildfire('the-road-ahead', 'The Road Ahead', 'peace'),
  wildfire('taiko-1', 'Taiko 1', 'war'),
  wildfire('taiko-2', 'Taiko 2', 'war'),
  wildfire('dried-tears', 'Dried Tears', 'war')
]);

export { MUSIC_TRACKS };
