// Prepoznavanje greške pri učitavanju odvojenog dijela koda (REQ-SW-1404, #925).
const CHUNK_ERROR_PATTERN = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

function isChunkLoadError(error) {
  if (!error) return false;
  if (error.name === 'ChunkLoadError') return true;
  return CHUNK_ERROR_PATTERN.test(String(error.message ?? error));
}

export { isChunkLoadError };
