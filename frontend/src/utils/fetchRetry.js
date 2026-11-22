// Kratki retry za prolazne 404 tokom obracuna poteza / soft-refresh remounta (jedna SQLite konekcija).
const NOT_FOUND_PATTERN = /nije pronadjena|nije nadjena|ne postoji|not found/i;

function isTransientNotFound(error) {
  const message = String(error?.message ?? error ?? '');
  return NOT_FOUND_PATTERN.test(message);
}

async function withFetchRetry(load, { attempts = 3, delayMs = 250 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !isTransientNotFound(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
    }
  }
  throw lastError;
}

export { isTransientNotFound, withFetchRetry };
