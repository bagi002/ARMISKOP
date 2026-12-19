// Tekstovi i pomocne funkcije kartice Sunarodnici (REQ-SW-649, REQ-SW-706, REQ-SW-708).
const CONTROL_OPTIONS = Object.freeze([
  {
    key: 'ai',
    label: 'Vodi je njena vlada',
    hint: 'Preporučeno. Ti ostaješ na svojoj državi; vlada u egzilu sama gradi gerilu, ulaže u svoju naciju i bira trenutak ustanka.'
  },
  {
    key: 'player',
    label: 'Ja prelazim na nju',
    hint: 'Ti vodiš novu vladu, a tvojom sadašnjom državom od tog trenutka upravlja njena vlada.'
  }
]);

const CONTROLLER_LABELS = Object.freeze({ ai: 'Vodi njena vlada', sponsor: 'Vodiš ti', player: 'Vodi drugi igrač' });

function describeController(key) {
  return CONTROLLER_LABELS[key] ?? 'Vodi njena vlada';
}

function sumKinAbroad(hosts = []) {
  return hosts.reduce((sum, host) => sum + (Number(host.kinPopulation) || 0), 0);
}

function isAboveThreshold(city, thresholdPercent) {
  return Number(city.sharePercent) > Number(thresholdPercent);
}

export { CONTROL_OPTIONS, describeController, isAboveThreshold, sumKinAbroad };
