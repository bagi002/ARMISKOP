import { preferenceLabel } from './engineerTraits.js';
import { ADVANCEMENT_PER_LEVEL, PREFERENCE_BONUS } from './engineerJobBoard.js';
import { JOB_SWITCH_MIN_GAIN, JOB_SWITCH_MIN_TURNS } from './engineerJobMarketPolicy.js';

// Razlog posla i promjene posla (REQ-SW-1596): čuva se uz inženjera kao mali zapis, a tekst se pravi pri prikazu.
const percent = (ratio) => Math.round((ratio - 1) * 100);
const eur = (amount) => `${Math.round(amount).toLocaleString('sr-RS')} EUR`;
const LOSS_CODES = Object.freeze(['lost_job', 'excess', 'repatriated']);

// offer: { place, earnings, preferenceMatched }; previous: raniji zapis (pamti zašto je ostao bez posla).
function buildJobNote({ code, turn, offer = null, gain = null, fromName = null, previous = null }) {
  const note = { code, turn };
  if (offer) {
    Object.assign(note, { earnings: Math.round(offer.earnings), level: offer.place.level, preference: offer.preferenceMatched });
  }
  if (gain !== null) note.gain = percent(gain);
  if (fromName) note.from = fromName;
  if (code === 'hired' && previous && LOSS_CODES.includes(previous.code)) {
    note.lost = { code: previous.code, turn: previous.turn, from: previous.from ?? null };
  }
  return note;
}

function describeLoss({ code, turn, from }) {
  const place = from ? ` (${from})` : '';
  if (code === 'excess') return `U potezu ${turn} mjesto je izgubilo nivo, pa je kao višak ostao bez posla${place}.`;
  if (code === 'repatriated') return `U potezu ${turn} se vratio u svoju državu poslije izlaska iz konfederacije.`;
  return `U potezu ${turn} je ostao bez posla jer je mjesto zatvoreno ili prešlo drugoj državi${place}.`;
}

function describeChoice(note, preference) {
  if (note.earnings === undefined) return '';
  const parts = [`njegov rad tu donosi državi oko ${eur(note.earnings)} po potezu`,
    `nivo ${note.level} daje +${Math.round(note.level * ADVANCEMENT_PER_LEVEL * 100)}% za napredovanje`];
  if (note.preference) parts.push(`sklonost (${preferenceLabel(preference)?.toLowerCase()}) još +${percent(PREFERENCE_BONUS)}%`);
  return ` Presudilo je: ${parts.join(', ')}.`;
}

// Zašto je tu i zašto je promijenio posao. Bez zapisa: posao od prije novih pravila.
function describeJobNote(note, { preference = null, isWorking = true } = {}) {
  if (!note) return isWorking ? 'Ovdje radi od ranije; razlog izbora tada nije bilježen.' : 'Traži posao svakog poteza.';
  if (LOSS_CODES.includes(note.code)) return `${describeLoss(note)} Traži posao svakog poteza.`;
  const better = note.gain === undefined ? '' : ` jer mu to mjesto vrijedi ${note.gain}% više`;
  const from = note.from ? ` iz: ${note.from}` : '';
  const openings = {
    switched: `U potezu ${note.turn} je sam prešao ovamo${from}${better}.`,
    migrated: `U potezu ${note.turn} se sam odselio ovamo zbog boljeg posla${better}.`,
    hired: `U potezu ${note.turn} je sam izabrao ovaj posao među slobodnim mjestima.`
  };
  const before = note.lost ? `${describeLoss(note.lost)} ` : '';
  return `${before}${openings[note.code] ?? openings.hired}${describeChoice(note, preference)}`;
}

const JOB_STAY_RULE = `Posao mijenja sam, najranije poslije ${JOB_SWITCH_MIN_TURNS} poteza, i to samo za mjesto koje mu vrijedi bar ${percent(JOB_SWITCH_MIN_GAIN)}% više.`;

export { JOB_STAY_RULE, buildJobNote, describeJobNote };
