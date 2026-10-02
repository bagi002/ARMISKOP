import ContractCard from '../procurement/ContractCard';
import MarketNegotiationsTab from '../procurement/MarketNegotiationsTab';

// Ugovori i pregovori firme iz ugla kompanije (REQ-SW-161..164); akcije kupca su na marketu.
function CompanyContractsSection({ detail }) {
  const openContracts = detail.contracts.filter((contract) => ['active', 'paused_payment', 'paused_delivery'].includes(contract.status));
  const closedContracts = detail.contracts.filter((contract) => !openContracts.includes(contract));

  return (
    <>
      <section className="panel-card procurement-contracts">
        <h3>Aktivni ugovori ({openContracts.length})</h3>
        {openContracts.length === 0 ? <p className="muted-text">Nema aktivnih ugovora.</p> : null}
        {openContracts.map((contract) => <ContractCard key={contract.id} contract={contract} timeline={detail.timeline} />)}
      </section>
      <h3 className="companies-subheading">Pregovori (poslednjih 40)</h3>
      <MarketNegotiationsTab negotiations={detail.negotiations} timeline={detail.timeline} emptyText="Firma jos nije pregovarala ni sa jednim kupcem." />
      {closedContracts.length > 0 ? (
        <section className="panel-card procurement-contracts">
          <h3>Zavrseni i otkazani ugovori ({closedContracts.length})</h3>
          {closedContracts.slice(0, 20).map((contract) => <ContractCard key={contract.id} contract={contract} timeline={detail.timeline} />)}
        </section>
      ) : null}
    </>
  );
}

export default CompanyContractsSection;
