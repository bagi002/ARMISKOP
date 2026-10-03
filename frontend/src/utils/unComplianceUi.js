// Filteri i redosled tabele nadzora (REQ-SW-208): clanice sa prekrsajima su prve.
const UN_COMPLIANCE_FILTERS = Object.freeze([
  { key: 'all', label: 'Sve' },
  { key: 'violations', label: 'Sa prekrsajima' },
  { key: 'restricted', label: 'Sa ogranicenjima' },
  { key: 'compliant', label: 'Uskladjene' }
]);

function isRestricted(row) {
  return Boolean(row.marketPurchaseBan) || (row.blockedCategories ?? []).length > 0;
}

function matchesComplianceFilter(row, filterKey) {
  if (filterKey === 'violations') return row.violationCount > 0;
  if (filterKey === 'restricted') return isRestricted(row);
  if (filterKey === 'compliant') return row.violationCount === 0;
  return true;
}

function filterComplianceBoard(board, filterKey, query) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  return (board ?? [])
    .filter((row) => matchesComplianceFilter(row, filterKey))
    .filter((row) => !normalizedQuery || String(row.stateName ?? '').toLowerCase().includes(normalizedQuery))
    .sort((left, right) => right.violationCount - left.violationCount || String(left.stateName).localeCompare(String(right.stateName)));
}

function summarizeCompliance(board, totalViolationCount) {
  const rows = board ?? [];
  return [
    { key: 'members', label: 'Pod nadzorom', value: rows.length, hint: 'Aktivne clanice' },
    { key: 'restricted', label: 'Sa ogranicenjima', value: rows.filter(isRestricted).length, hint: 'Zabrana kupovine ili kategorija' },
    { key: 'violating', label: 'Sa prekrsajima', value: rows.filter((row) => row.violationCount > 0).length,
      hint: 'Clanice koje krse obaveze', tone: rows.some((row) => row.violationCount > 0) ? 'alert' : '' },
    { key: 'total', label: 'Ukupno prekrsaja', value: Number(totalViolationCount ?? 0), hint: 'Po svim pragovima' }
  ];
}

export { UN_COMPLIANCE_FILTERS, filterComplianceBoard, matchesComplianceFilter, summarizeCompliance };
