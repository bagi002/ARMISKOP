// Dvogodisnji puls zahtjeva republike (REQ-SW-614): januar svake druge godine od starta partije.
function isRightsDemandPulse({ currentYear, currentMonth, startYear }) {
  const year = Number(currentYear);
  const start = Number(startYear);
  return Number(currentMonth) === 1 && Number.isInteger(year) && Number.isInteger(start)
    && year > start && (year - start) % 2 === 0;
}

// Sljedeci januar svake druge godine od starta (isti puls kao isRightsDemandPulse).
function nextRightsDemandPulse({ startYear, currentYear, currentMonth }) {
  const start = Number(startYear);
  let year = Number(currentYear);
  const month = Number(currentMonth);
  if (!Number.isInteger(start) || !Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (month > 1) year += 1;
  while (year <= start || (year - start) % 2 !== 0) year += 1;
  return { year, month: 1 };
}

export { isRightsDemandPulse, nextRightsDemandPulse };
