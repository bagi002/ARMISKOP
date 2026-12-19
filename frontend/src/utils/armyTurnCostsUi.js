import { formatRoundedNumber } from './displayNumber.js';

const TURN_COST_ROWS = [
  { key: 'salary', label: 'Plate vojnika', rule: '2 EUR po vojniku; rezervni sastav 5x manje, Rezerva bez plata' },
  { key: 'upkeep', label: 'Održavanje naoružanja', rule: 'po spremnosti naoružanja, sa faktorom vlade' },
  { key: 'installments', label: 'Rate ugovora', rule: 'rate nabavki koje dospjevaju do sljedećeg poteza' }
];

// Troskovi vojske po potezu (REQ-SW-486); bez podatka sa servera pada nazad na samo odrzavanje.
function resolveArmyTurnCosts(army) {
  const source = army?.turnCosts;
  const salary = Number(source?.salary ?? 0);
  const upkeep = Number(source ? source.upkeep : army?.upkeep?.perTurn ?? 0);
  const installments = Number(source?.installments ?? 0);
  return { salary, upkeep, installments, total: salary + upkeep + installments };
}

function describeTurnCosts(costs) {
  const parts = [`plate ${formatRoundedNumber(costs.salary)}`, `održavanje ${formatRoundedNumber(costs.upkeep)}`];
  if (costs.installments > 0) parts.push(`rate ${formatRoundedNumber(costs.installments)}`);
  return parts.join(' · ');
}

export { TURN_COST_ROWS, describeTurnCosts, resolveArmyTurnCosts };
