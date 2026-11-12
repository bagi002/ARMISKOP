import { findPerk } from '../../../../shared/government/index.js';
import { listStateGovernmentPosts } from '../../repositories/simulationGovernmentRepository.js';

// Nosilac funkcije za panel mandata; null znaci da funkciju vodi vrsilac duznosti (REQ-SW-376).
async function findPostHolder(stateId, post) {
  const entry = (await listStateGovernmentPosts(stateId)).find((item) => item.post === post);
  if (!entry) return null;
  const { engineer } = entry;
  return {
    id: engineer.id,
    fullName: `${engineer.firstName} ${engineer.lastName}`,
    perkLabel: findPerk(engineer.perkKey)?.label ?? null,
    appointedTurn: entry.appointedTurn
  };
}

export { findPostHolder };
