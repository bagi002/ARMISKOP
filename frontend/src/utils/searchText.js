// Pretraga po tekstu (REQ-SW-1437): „nis“ i „Niš“, „djakovo“ i „Đakovo“ su isti upit.
function normalizeSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .trim();
}

// Isti tekst i sa đ (ili dj) kao d: „dakovo“ takođe nalazi Đakovo i Djakovo (REQ-SW-1440).
function searchVariants(value) {
  const text = normalizeSearch(value);
  return text.includes('dj') ? [text, text.replaceAll('dj', 'd')] : [text];
}

// Prazan upit odgovara svemu; inače bar jedan tekst sadrži upit.
function matchesSearch(query, ...texts) {
  const needle = normalizeSearch(query);
  return !needle || texts.some((text) => searchVariants(text).some((variant) => variant.includes(needle)));
}

export { matchesSearch, normalizeSearch, searchVariants };
