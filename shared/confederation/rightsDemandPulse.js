// Godisnji puls zahtjeva republike (REQ-SW-614 / REQ-SW-851): januar svake godine poslije startne.
function isRightsDemandPulse({ currentYear, currentMonth, startYear }) {
  const year = Number(currentYear);
  const start = Number(startYear);
  return Number(currentMonth) === 1 && Number.isInteger(year) && Number.isInteger(start) && year > start;
}

// Sljedeci januar poslije startne godine (isti puls kao isRightsDemandPulse).
function nextRightsDemandPulse({ startYear, currentYear, currentMonth }) {
  const start = Number(startYear);
  let year = Number(currentYear);
  const month = Number(currentMonth);
  if (!Number.isInteger(start) || !Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (month > 1) year += 1;
  return { year: Math.max(year, start + 1), month: 1 };
}

// Samoinicijativni ustupci KF po politici (REQ-SW-850): januar svake druge godine od starta.
function isConfederationPolicyPulse({ currentYear, currentMonth, startYear }) {
  return isRightsDemandPulse({ currentYear, currentMonth, startYear })
    && (Number(currentYear) - Number(startYear)) % 2 === 0;
}

export { isConfederationPolicyPulse, isRightsDemandPulse, nextRightsDemandPulse };
