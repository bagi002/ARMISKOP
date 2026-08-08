import UnComplianceCard from './UnComplianceCard';

function UnComplianceTab({ unOrganization }) {
  const complianceBoard = unOrganization.complianceBoard ?? [];
  const violatingMembers = complianceBoard.filter((complianceRow) => complianceRow.violationCount > 0);
  const restrictedMembers = complianceBoard.filter(
    (complianceRow) => complianceRow.marketPurchaseBan || complianceRow.blockedCategories.length > 0
  );

  return (
    <div className="un-tab-panel">
      <section className="un-block">
        <header className="un-block-head">
          <h3>Sprovedba rezolucija</h3>
          <p className="muted-text">
            Prikaz stvarnog dejstva svih rezolucija koje su na snazi, po svakoj aktivnoj clanici UN.
          </p>
        </header>

        <div className="un-metric-row">
          <span>Clanica pod nadzorom: {complianceBoard.length}</span>
          <span>Sa ogranicenjima: {restrictedMembers.length}</span>
          <span className={violatingMembers.length > 0 ? 'is-alert' : ''}>
            Sa prekrsajima: {violatingMembers.length}
          </span>
          <span>Ukupno prekrsaja: {unOrganization.totalViolationCount ?? 0}</span>
        </div>

        {complianceBoard.length > 0 ? (
          <div className="un-compliance-grid">
            {complianceBoard.map((complianceRow) => (
              <UnComplianceCard key={complianceRow.stateId} complianceRow={complianceRow} />
            ))}
          </div>
        ) : (
          <p className="muted-text">UN nema aktivnih clanica, pa nema ni sta da nadzire.</p>
        )}
      </section>
    </div>
  );
}

export default UnComplianceTab;
