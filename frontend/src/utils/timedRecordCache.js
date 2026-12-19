// Posljednji zapis po kljucu (REQ-SW-954). Drzi samo jedan zapis: promjena partije, sjedista ili poteza ga zamjenjuje.
// `isFresh` odlucuje da li je potreban nov zahtjev; stariji zapis istog kljuca se prikazuje dok novi ne stigne.
function createTimedRecordCache(ttlMs, now = () => Date.now()) {
  let entry = null;
  const find = (key) => (entry?.key === key ? entry : null);
  return {
    read: (key) => find(key)?.record ?? null,
    isFresh: (key) => Boolean(find(key)) && now() - entry.at < ttlMs,
    write: (key, record) => { entry = { key, record, at: now() }; }
  };
}

export { createTimedRecordCache };
