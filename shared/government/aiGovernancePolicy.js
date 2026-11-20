import { GOVERNMENT_POSTS } from './governmentCatalog.js';
import { listMandateOptions } from './mandateRegistry.js';

// Koliko opcija mora biti ukljuceno po funkciji da bi se smatralo „punim“ AI upravljanjem.
function resolveExpectedOptionCounts() {
  return Object.fromEntries(GOVERNMENT_POSTS.map((post) => [post, listMandateOptions(post).length]));
}

// True kad premijer i sva ministarstva imaju ukljucene sve svoje opcije (REQ-SW-543).
function isFullyAiGoverned(enabledCountByPost) {
  const expected = resolveExpectedOptionCounts();
  return GOVERNMENT_POSTS.every((post) => {
    const need = expected[post] ?? 0;
    return need > 0 && Number(enabledCountByPost?.[post] ?? 0) >= need;
  });
}

export { isFullyAiGoverned, resolveExpectedOptionCounts };
