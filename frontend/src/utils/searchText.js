// Pretraga po tekstu (REQ-SW-1437): „nis“ i „Niš“, „djakovo“ i „Đakovo“ su isti upit.
function normalizeSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .trim();
}

// Prazan upit odgovara svemu; inače bar jedan tekst sadrži upit.
function matchesSearch(query, ...texts) {
  const needle = normalizeSearch(query);
  return !needle || texts.some((text) => normalizeSearch(text).includes(needle));
}

export { matchesSearch, normalizeSearch };
