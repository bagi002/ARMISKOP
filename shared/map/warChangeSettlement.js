// Sta se po zavrsetku rata desava sa poljem ciji drzalac i zvanicni vlasnik vise nisu aktivni protivnici
// (REQ-SW-130, REQ-SW-944): 'recognize' - drzalac postaje zvanicni vlasnik; 'return' - polje se vraca vlasniku;
// 'keep' - ostaje okupirano. Polje trece drzave, oteto od nekog drugog, ne postaje svojina bez ikakvog rata sa njom.
function resolveWarChange({ stillOpposed, everOpposed, holderIsConfederation, officialIsRegular, holderIsRegular, holderAtWar, reserved }) {
  if (stillOpposed) return 'keep';
  // Federalni plijen ostaje nepriznat dok se ne raspodijeli u miru (REQ-SW-527).
  if (holderIsConfederation) return 'keep';
  if (everOpposed || !officialIsRegular || !holderIsRegular) return 'recognize';
  return holderAtWar || reserved ? 'keep' : 'return';
}

export { resolveWarChange };
