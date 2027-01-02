// Dosije: koji perk radi, koji miruje i zašto, i kada inženjer bira sljedeći (REQ-SW-1658).
import { PERK_CHOICE_LEVELS, PERK_PLACES, PERK_PLACE_LABELS, findEngineerPerk } from './engineerPerkCatalog.js';
import { resolveDuePerkChoices } from './engineerPerkChoicePolicy.js';

const AWAY_REASONS = Object.freeze({
  government: 'miruje dok je u vladi', diplomat: 'miruje dok je u ambasadi', unemployed: 'miruje dok je bez posla'
});

// Vrsta mjesta na kojem inženjer sada radi; u vladi, ambasadi i bez posla je nema.
function resolvePerkPlace(engineer, status) {
  if (Object.hasOwn(AWAY_REASONS, status)) return null;
  return engineer.workplaceType ?? PERK_PLACES.factory;
}

function describePerkEntry(perk, choice, place, status) {
  const active = perk.place === place;
  return {
    key: perk.key,
    label: perk.label,
    effect: perk.effect,
    diploma: perk.diploma,
    level: choice.level ?? null,
    turn: choice.turn,
    active,
    reason: active
      ? `radi u ${PERK_PLACE_LABELS[perk.place]}`
      : AWAY_REASONS[status] ?? `radi samo u ${PERK_PLACE_LABELS[perk.place]}`
  };
}

function describeNextChoice(engineer, place, turnNumber) {
  const chosenCount = engineer.workPerks?.length ?? 0;
  if (chosenCount >= PERK_CHOICE_LEVELS.length) return 'Oba izbora su iskorištena.';
  if (resolveDuePerkChoices(engineer) === 0) return `Sljedeći perk bira na nivou ${PERK_CHOICE_LEVELS[chosenCount]}.`;
  if (!place) return 'Novi perk bira kada se vrati na posao.';
  if ((engineer.perkReadyTurn ?? 0) > turnNumber + 1) return `Novi perk bira u potezu ${engineer.perkReadyTurn}.`;
  return 'Novi perk bira u sljedećem potezu.';
}

function describeEngineerPerks(engineer, status, turnNumber) {
  const place = resolvePerkPlace(engineer, status);
  const entries = [{ key: engineer.skill, turn: engineer.graduatedTurn }, ...(engineer.workPerks ?? [])];
  return {
    entries: entries.flatMap((choice) => {
      const perk = findEngineerPerk(choice.key);
      return perk ? [describePerkEntry(perk, choice, place, status)] : [];
    }),
    nextChoice: describeNextChoice(engineer, place, turnNumber)
  };
}

export { describeEngineerPerks };
