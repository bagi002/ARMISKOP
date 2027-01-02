// Mjerač radi samo na svojoj bazi (REQ-SW-1571): nikad u backend/data, ni preko prečice (symlink).
import fs from 'node:fs';
import path from 'node:path';

// Stvarna putanja i kad fajl još ne postoji: razrješava se najbliži postojeći roditelj.
function stvarnaPutanja(putanja) {
  let dio = path.resolve(putanja);
  const ostatak = [];
  while (!fs.existsSync(dio) && path.dirname(dio) !== dio) {
    ostatak.unshift(path.basename(dio));
    dio = path.dirname(dio);
  }
  return path.join(fs.realpathSync(dio), ...ostatak);
}

function uZivojBazi(putanja) {
  const dijelovi = stvarnaPutanja(putanja).split(path.sep).map((dio) => dio.toLowerCase());
  return dijelovi.some((dio, i) => dio === 'backend' && dijelovi[i + 1] === 'data');
}

function provjeriPutanju(putanja) {
  if (uZivojBazi(putanja)) {
    throw new Error(`Mjerač ne radi u backend/data: ${putanja}. Izaberi drugi izlazni folder.`);
  }
  return stvarnaPutanja(putanja);
}

// Folder jedne partije. Baza bez stanja mjerača je tuđa, pa se ne dira.
function pripremiFolder(folder) {
  const cilj = provjeriPutanju(folder);
  const baza = provjeriPutanju(path.join(cilj, 'partija.sqlite'));
  const stanje = provjeriPutanju(path.join(cilj, 'stanje.json'));
  if (fs.existsSync(baza) && !fs.existsSync(stanje)) {
    throw new Error(`U ${cilj} postoji baza koju mjerač nije napravio.`);
  }
  fs.mkdirSync(cilj, { recursive: true });
  return { baza, stanje };
}

export { pripremiFolder, provjeriPutanju, stvarnaPutanja, uZivojBazi };
