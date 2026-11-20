// Sirocad za Full AI bootstrap (REQ-SW-559): ima vojsku i vec neki AI mandat,
// ali nema defense.generals. Cista igracka drzava (0 mandata) se ne bootstrapuje.
function isMilitaryAiOrphan({ hasArmy, hasAnyEnabledMandate, hasDefenseGenerals }) {
  return Boolean(hasArmy) && Boolean(hasAnyEnabledMandate) && !hasDefenseGenerals;
}

export { isMilitaryAiOrphan };
