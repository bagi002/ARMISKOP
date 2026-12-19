// Strelice, Home i End u registru (REQ-SW-1284): indeks sljedećeg reda ili null kada taster ne mijenja izbor.
function nextRegistryIndex(key, index, count) {
  if (!count) return null;
  const targets = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: count - 1 };
  if (!(key in targets)) return null;
  return Math.max(0, Math.min(count - 1, targets[key]));
}

export { nextRegistryIndex };
