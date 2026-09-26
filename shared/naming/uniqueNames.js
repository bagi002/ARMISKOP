// Imena se porede bez razlike velikih/malih slova i visestrukih razmaka ("Novi  Sad" = "novi sad").
function nameKey(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('sr-Latn');
}

function buildNameKeySet(names) {
  return new Set([...names].map(nameKey).filter(Boolean));
}

function isNameTaken(name, existingNames) {
  const key = nameKey(name);
  return key !== '' && [...existingNames].some((existing) => nameKey(existing) === key);
}

// Prvo ime koje se ponavlja u listi (prazna imena se preskacu) ili null.
function findDuplicateName(names) {
  const seen = new Set();
  for (const name of names) {
    const key = nameKey(name);
    if (!key) continue;
    if (seen.has(key)) return String(name).trim();
    seen.add(key);
  }
  return null;
}

export { buildNameKeySet, findDuplicateName, isNameTaken, nameKey };
