import { nameKey } from '../naming/uniqueNames.js';
import { findDevelopmentCompanyType } from './developmentCompanyCatalog.js';

// Podrazumijevano ime razvojne kompanije (REQ-SW-1725): vrsta + naziv iz države (npr. Projektni biro Triglav), bez
// ponavljanja u partiji. Država koja nije u spisku dobija opšte nazive.
const EPITHETS = Object.freeze([
  'Iskra', 'Zora', 'Napredak', 'Polet', 'Budućnost', 'Sokol', 'Orao', 'Kristal', 'Titan', 'Kosmos',
  'Galeb', 'Javor', 'Hrast', 'Obala', 'Zvijezda', 'Nova', 'Meridijan', 'Putokaz', 'Temelj', 'Vizija'
]);

const STATE_EPITHETS = Object.freeze(Object.fromEntries(Object.entries({
  Jugoslavija: ['Triglav', 'Vardar', 'Avala', 'Jadran', 'Sutjeska', 'Dinara'],
  Srbija: ['Avala', 'Morava', 'Kopaonik', 'Dunav', 'Zlatibor', 'Tara'],
  Hrvatska: ['Velebit', 'Jadran', 'Drava', 'Medvednica', 'Biokovo', 'Učka'],
  Slovenija: ['Triglav', 'Soča', 'Pohorje', 'Sava', 'Karavanke', 'Krka'],
  BiH: ['Bjelašnica', 'Neretva', 'Vrbas', 'Romanija', 'Majevica', 'Una'],
  Albanija: ['Dajti', 'Drin', 'Skenderbeg', 'Tomor', 'Vjosa', 'Korab'],
  Bugarska: ['Balkan', 'Marica', 'Rila', 'Pirin', 'Vitoša', 'Iskar'],
  'Mađarska': ['Tisa', 'Duna', 'Balaton', 'Mátra', 'Puszta', 'Bakony'],
  'Grčka': ['Olimp', 'Pind', 'Egej', 'Parnas', 'Delfi', 'Helios'],
  Rumunija: ['Karpati', 'Olt', 'Prahova', 'Dacia', 'Bucegi', 'Siret'],
  Turska: ['Anadolija', 'Bosfor', 'Toros', 'Marmara', 'Ararat', 'Sakarya']
}).map(([state, names]) => [nameKey(state), Object.freeze(names)])));

function pickDefaultDevelopmentCompanyName(typeKey, index, usedNames = [], stateName = null) {
  const label = findDevelopmentCompanyType(typeKey)?.label ?? 'Razvojna kompanija';
  const used = new Set([...usedNames].map(nameKey));
  const own = STATE_EPITHETS[nameKey(stateName ?? '')] ?? [];
  const pool = [...own, ...EPITHETS];
  // Država sa svojim nazivima prvo troši njih, pa tek onda opšte.
  const start = Math.max(0, Math.floor(Number(index) || 0));
  for (let round = 1; ; round += 1) {
    for (const group of own.length ? [own, EPITHETS] : [pool]) {
      for (let offset = 0; offset < group.length; offset += 1) {
        const epithet = group[(start + offset) % group.length];
        const name = round === 1 ? `${label} ${epithet}` : `${label} ${epithet} ${round}`;
        if (!used.has(nameKey(name))) return name;
      }
    }
  }
}

export { pickDefaultDevelopmentCompanyName };
