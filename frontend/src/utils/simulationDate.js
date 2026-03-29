const monthNames = [
  'Januar',
  'Februar',
  'Mart',
  'April',
  'Maj',
  'Jun',
  'Jul',
  'Avgust',
  'Septembar',
  'Oktobar',
  'Novembar',
  'Decembar'
];

function normalizeMonth(monthValue) {
  const monthNumber = Number(monthValue);

  if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return 1;
  }

  return monthNumber;
}

function resolveCurrentYear(simulation) {
  const parsedYear = Number(simulation.currentYear);

  if (Number.isInteger(parsedYear)) {
    return parsedYear;
  }

  return simulation.startYear;
}

function resolveCurrentMonthName(monthValue) {
  const monthNumber = normalizeMonth(monthValue);
  return monthNames[monthNumber - 1];
}

export { normalizeMonth, resolveCurrentMonthName, resolveCurrentYear };
