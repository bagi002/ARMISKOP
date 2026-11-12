// Celije sporazuma po vrsti promene: povratak saveznicima, pripojeni i vraceni delovi
// zona, prenosi odredbi i demilitarizovane zone.
function collectAgreementCells(agreement) {
  const cells = { ally: [], annex: [], return: [], transfer: [], demilitarized: [] };
  (agreement.zoneSettlements ?? []).forEach((zone) => {
    const key = zone.kind === 'ally_return' ? 'ally' : zone.decision === 'return' ? 'return' : 'annex';
    cells[key].push(...(zone.mapCells ?? []));
  });
  (agreement.clauses ?? []).forEach((clause) => {
    (clause.territoryMovements ?? []).forEach((movement) => cells.transfer.push(...(movement.mapCells ?? [])));
    if (clause.type === 'demilitarized_zone') cells.demilitarized.push(...(clause.mapCells ?? []));
    if (clause.type === 'state_restoration') cells.transfer.push(...(clause.mapCells ?? []));
  });
  return cells;
}

function hasAgreementMapChanges(agreement) {
  const cells = collectAgreementCells(agreement);
  return Object.values(cells).some((list) => list.length > 0);
}

function describeZoneSettlement(zone) {
  const km2 = `${Number(zone.amountKm2).toLocaleString('sr-RS')} km2`;
  if (zone.kind === 'ally_return') {
    return `${zone.holderStateName} vraca savezniku ${zone.officialStateName} ${km2} (${zone.cellCount} celija).`;
  }
  return zone.decision === 'return'
    ? `${zone.holderStateName} vraca ${km2} (${zone.cellCount} celija) drzavi ${zone.officialStateName}.`
    : `${zone.holderStateName} zadrzava ${km2} (${zone.cellCount} celija) ranije zvanicne teritorije drzave ${zone.officialStateName}.`;
}

export { collectAgreementCells, describeZoneSettlement, hasAgreementMapChanges };
