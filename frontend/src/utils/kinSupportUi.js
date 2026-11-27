// Tekstovi i pomocne funkcije kartice Sunarodnici (REQ-SW-649, REQ-SW-706, REQ-SW-708).
const CONTROL_OPTIONS = Object.freeze([
  {
    key: 'ai',
    label: 'Vodi je AI',
    hint: 'Preporuceno. Ti ostajes na svojoj drzavi; vlada u egzilu sama gradi gerilu, ulaze u svoju naciju i bira trenutak ustanka.'
  },
  {
    key: 'player',
    label: 'Ja prelazim na nju',
    hint: 'Ti vodis novu vladu, a tvoja sadasnja drzava od tog trenutka prelazi na AI.'
  }
]);

const CONTROLLER_LABELS = Object.freeze({ ai: 'Vodi AI', sponsor: 'Vodis ti', player: 'Vodi drugi igrac' });

function describeController(key) {
  return CONTROLLER_LABELS[key] ?? 'Vodi AI';
}

function sumKinAbroad(hosts = []) {
  return hosts.reduce((sum, host) => sum + (Number(host.kinPopulation) || 0), 0);
}

function isAboveThreshold(city, thresholdPercent) {
  return Number(city.sharePercent) > Number(thresholdPercent);
}

export { CONTROL_OPTIONS, describeController, isAboveThreshold, sumKinAbroad };
