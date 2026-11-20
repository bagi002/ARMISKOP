// Prednost na terenu mora biti stvarna, ne 1 celija (REQ-SW-548).
// weHold / theyHold: okupirane celije u odnosu na drugu stranu.
function hasMeaningfulLead(weHold = 0, theyHold = 0) {
  const us = Math.max(0, Number(weHold) || 0);
  const them = Math.max(0, Number(theyHold) || 0);
  if (us <= them) return false;
  return us - them >= Math.max(2, Math.ceil(0.1 * (us + them)));
}

export { hasMeaningfulLead };
