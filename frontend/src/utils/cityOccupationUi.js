import { OCCUPATION_EXODUS_RATE, OCCUPIED_CITY_INCOME_PENALTY } from './economyEngine.js';

const OCCUPATION_PENALTY_PERCENT = Math.round(OCCUPIED_CITY_INCOME_PENALTY * 100);
const OCCUPATION_EXODUS_PERCENT = Math.round(OCCUPATION_EXODUS_RATE * 100);

function occupationBadgeLabel(city, { short = false } = {}) {
  return !short && city.occupiedFromStateName ? `Okupiran (${city.occupiedFromStateName})` : 'Okupiran';
}

function occupationTitle(city) {
  const owner = city.occupiedFromStateName ? ` države ${city.occupiedFromStateName}` : '';
  const income = city.occupationPenaltyExempt
    ? 'daje pun prihod (većina stanovnika je nacionalnosti okupatora)'
    : `tokom rata daje ${100 - OCCUPATION_PENALTY_PERCENT}% prihoda (-${OCCUPATION_PENALTY_PERCENT}% poreza i profita fabrika)`;
  return `Okupiran grad${owner}: ${income}, a svaki potez ${OCCUPATION_EXODUS_PERCENT}% stanovnika se iseljava u gradove matične države; `
    + 'poslije mirovnog sporazuma postaje punopravno vlasništvo.';
}

export { OCCUPATION_PENALTY_PERCENT, occupationBadgeLabel, occupationTitle };
