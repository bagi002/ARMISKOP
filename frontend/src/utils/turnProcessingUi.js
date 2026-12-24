// Tekstovi ekrana obrade (REQ-SW-666, REQ-SW-1454). Faze i koraci su ključevi koje šalje server, istim redom.
const TURN_PHASES = Object.freeze([
  { key: 'calculation', label: 'Obračun svijeta', message: 'Obrađuju se kretanja, bitke i privreda.' },
  { key: 'decisions', label: 'Odluke', message: 'Na redu su odluke vlada, generala i uprava.' },
  { key: 'chronicle', label: 'Hronika', message: 'Priprema se izdanje Hronike Svijeta.' }
]);

const DECISION_STEPS = Object.freeze([
  { key: 'companies', label: 'nabavka i kompanije' },
  { key: 'governments', label: 'vlade i budžeti' },
  { key: 'army', label: 'odbrana i generali' },
  { key: 'diplomacy', label: 'diplomatija' }
]);

const LONG_TURN_MS = 10000;
const LONG_TURN_TEXT = 'Veliki svijet, obrada traje duže.';

function describeDecisionStep(step) {
  const index = DECISION_STEPS.findIndex(({ key }) => key === step);
  return index < 0 ? null : { position: index + 1, total: DECISION_STEPS.length, label: DECISION_STEPS[index].label };
}

export { DECISION_STEPS, LONG_TURN_MS, LONG_TURN_TEXT, TURN_PHASES, describeDecisionStep };
