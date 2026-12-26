import { PREMIER_POST } from './governmentCatalog.js';
import { resolveGovernmentBonuses } from './governmentBonusPolicy.js';

// Procena za izbor kandidata: bonusi vlade kada bi kandidat preuzeo funkciju (puna snaga, posle prvog poteza).
// posts: trenutne funkcije [{ post, appointedTurn, engineer }]; candidate: { id, perkKey, perkLevel|perkXp, level }.
function projectAppointment(posts, post, candidate, currentTurn) {
  const settled = currentTurn - 1;
  const others = posts
    .filter((entry) => entry.post !== post && entry.engineer?.id !== candidate.id)
    .map((entry) => ({ ...entry, appointedTurn: Math.min(entry.appointedTurn, settled) }));
  const next = [...others, { post, appointedTurn: settled, engineer: candidate }];
  const resolved = resolveGovernmentBonuses(next, currentTurn);
  return {
    bonuses: resolved.bonuses,
    coordination: resolved.coordination,
    contribution: resolved.details[post] ?? null,
    details: resolved.details,
    isPremier: post === PREMIER_POST
  };
}

export { projectAppointment };
