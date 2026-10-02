import { CREDIT_RULES } from './companyConstants.js';

// Finansije kompanije (plan 5.7, 6.13): rezervacije su oznake nad istim novcem.
function resolveFreeCash({ cash, dueDebt, contractReserve, operatingReserve, approvedUnpaid }) {
  return Math.max(0, Number(cash || 0) - Number(dueDebt || 0) - Number(contractReserve || 0)
    - Number(operatingReserve || 0) - Number(approvedUnpaid || 0));
}

function resolveTargetLiquidity({ reserveTurns, averageFixedCosts, contractReserve, approvedInvestments }) {
  return Number(reserveTurns || 4) * Number(averageFixedCosts || 0) + Number(contractReserve || 0) + Number(approvedInvestments || 0);
}

// Firma je sama svoj vlasnik: sve iznad ciljne likvidnosti je razvojni fond.
function resolveDevelopmentFund({ cash, targetLiquidity }) {
  return Math.max(0, Number(cash || 0) - Number(targetLiquidity || 0));
}

function resolveCreditLimit({ unpaidContractValue, freeStockCost, enabled = true }) {
  if (!enabled) return 0;
  return CREDIT_RULES.contractShare * Number(unpaidContractValue || 0) + CREDIT_RULES.stockShare * Number(freeStockCost || 0);
}

// Kredit pokriva manjak za rad na ugovorima; otplata ima prednost cim racun predje operativnu rezervu.
function resolveCreditMovement({ cash, operatingReserve, drawn, limit, contractNeed }) {
  const shortfall = Math.max(0, Number(contractNeed || 0) + Number(operatingReserve || 0) - Number(cash || 0));
  const room = Math.max(0, Number(limit || 0) - Number(drawn || 0));

  if (shortfall > 0 && room > 0) {
    return { draw: Math.min(shortfall, room), repay: 0 };
  }

  // Prisilna otplata viska iznad limita placa se samo iz postojeceg novca; ostatak ostaje dug banci (REQ-SW-185).
  const surplus = Math.max(0, Number(cash || 0) - Number(operatingReserve || 0) - Number(contractNeed || 0));
  const forced = Math.max(0, Number(drawn || 0) - Number(limit || 0)) * CREDIT_RULES.repayShare;
  return { draw: 0, repay: Math.min(Number(drawn || 0), Math.max(0, Number(cash || 0)), Math.max(forced, surplus)) };
}

function resolveInterest(drawn) {
  return Number(drawn || 0) * CREDIT_RULES.interestPerTurn;
}

// Kredit povucen u toku poteza koristi se u proseku pola perioda (REQ-SW-185).
function resolvePeriodInterest({ openingDrawn, drawnInTurn }) {
  return resolveInterest(Math.max(0, Number(openingDrawn || 0)) + Math.max(0, Number(drawnInTurn || 0)) / 2);
}

// Finansiranje proizvodnje poteza: fiksni troskovi i dug pre ugovornog rada, zaliha samo iz sopstvenog viska.
function resolveProductionFunding({ cash, creditRoom, contractWorkNow, contractReserve, operatingReserve, dueDebt, allowStock }) {
  const obligations = Math.max(0, Number(operatingReserve || 0)) + Math.max(0, Number(dueDebt || 0));
  const ownCash = Number(cash || 0);
  const draw = Math.min(Math.max(0, Number(creditRoom || 0)), Math.max(0, Number(contractWorkNow || 0) + obligations - ownCash));
  const contract = Math.max(0, ownCash + draw - obligations);
  const committed = Math.max(Number(contractWorkNow || 0), Number(contractReserve || 0));
  const stock = allowStock ? Math.max(0, ownCash - obligations - committed) : 0;
  return { draw, contract, stock: Math.min(stock, Math.max(0, contract - Number(contractWorkNow || 0))) };
}

function detectCrisis({ freeCash, cash, operatingReserve, dueDebt }) {
  return (Number(freeCash || 0) <= 0 && Number(cash || 0) < Number(operatingReserve || 0)) || Number(dueDebt || 0) > 0;
}

function resolveCompanyStatus({ inCrisis, freeCash, operatingReserve }) {
  if (inCrisis) return 'crisis';
  return Number(freeCash || 0) < Number(operatingReserve || 0) ? 'caution' : 'healthy';
}

export {
  detectCrisis,
  resolveCompanyStatus,
  resolveCreditLimit,
  resolveCreditMovement,
  resolveDevelopmentFund,
  resolveFreeCash,
  resolveInterest,
  resolvePeriodInterest,
  resolveProductionFunding,
  resolveTargetLiquidity
};
