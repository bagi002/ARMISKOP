// Oblik imenice uz broj: 1 tenk, 2 tenka, 5 tenkova, 11 tenkova, 21 tenk.
function pickPlural(count, [one, few, many]) {
  const tens = Math.abs(count) % 100;
  const ones = tens % 10;
  if (tens >= 11 && tens <= 14) return many;
  if (ones === 1) return one;
  return ones >= 2 && ones <= 4 ? few : many;
}

export { pickPlural };
