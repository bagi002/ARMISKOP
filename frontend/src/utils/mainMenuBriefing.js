import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { buildLoadGameEntry } from './loadGameUi.js';

// Desni panel glavnog menija (REQ-SW-959): jedan pregled po stanju liste partija.
// loading -> error (put do biblioteke) -> first (nema partija) -> paused (samo GM partije) -> ready (posljednja SP/MP).

function formatGmCount(count) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (last === 1 && lastTwo !== 11) return `${count} GM partija čeka`;
  const isFew = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} GM ${isFew ? 'partije čekaju' : 'partija čeka'}`;
}

// MP sa zapamćenim sjedištem nastavlja kao taj igrač; MP bez sjedišta bira igrača pri ulasku; SP ulazi odmah.
function describeSeat(simulation, entry) {
  const capabilities = resolveModeCapabilities(simulation.mode);
  if (!capabilities.usesSeats || simulation.mode === 'single_player') return null;
  return entry.continueAs ? `Nastavljaš kao ${entry.continueAs.name}` : 'Igrača biraš pri ulasku';
}

function resolveMenuBriefing({ isLoading, error, simulation, pausedCount = 0, totalCount = 0 }, { readSeat = () => null, now = Date.now() } = {}) {
  if (isLoading) return { kind: 'loading' };
  if (error) {
    return {
      kind: 'error',
      title: 'Spisak partija nije učitan',
      message: 'Posljednju partiju sada ne možemo prikazati. Pokušaj ponovo ili je potraži u biblioteci „Učitaj partiju“.'
    };
  }
  if (!simulation && totalCount === 0) {
    return {
      kind: 'first',
      title: 'Prva partija',
      message: 'Još nema sačuvanih partija. „Nova igra“ vodi kroz izbor scenarija i države.'
    };
  }
  if (!simulation) {
    return {
      kind: 'paused',
      title: 'Nema SP ili MP partije za nastavak',
      message: `${formatGmCount(pausedCount)} u biblioteci. Razvoj GM modova je pauziran, pa se te partije otvaraju samo iz „Učitaj partiju“.`
    };
  }
  const entry = buildLoadGameEntry(simulation, { seatPlayerId: readSeat(simulation.id), now });
  return {
    kind: 'ready',
    entry,
    seatNote: describeSeat(simulation, entry),
    playedNote: entry.lastPlayedLabel === 'Nepoznato' ? null : `igrano ${entry.lastPlayedLabel.toLowerCase()}`,
    facts: [
      { label: 'Potez', value: entry.turnNumber, numeric: true },
      { label: 'Datum', value: entry.dateLabel },
      { label: 'Države', value: entry.stateCount, numeric: true }
    ]
  };
}

export { formatGmCount, resolveMenuBriefing };
