import { EmptyState, GamePanel, SectionHeader } from '../ui';
import ContractCard from '../procurement/ContractCard';
import MarketNegotiationsTab from '../procurement/MarketNegotiationsTab';

// Ugovori i pregovori firme iz ugla kompanije (REQ-SW-161..164); akcije kupca su na marketu.
function CompanyContractsSection({ detail }) {
  const openContracts = detail.contracts.filter((contract) => ['active', 'paused_payment', 'paused_delivery'].includes(contract.status));
  const closedContracts = detail.contracts.filter((contract) => !openContracts.includes(contract));

  return (
    <>
      <GamePanel eyebrow="Ugovori" title={`Aktivni ugovori (${openContracts.length})`} chamfered={false} className="procurement-contracts">
        {openContracts.length === 0 ? <EmptyState title="Nema aktivnih ugovora" /> : null}
        {openContracts.map((contract) => <ContractCard key={contract.id} contract={contract} timeline={detail.timeline} />)}
      </GamePanel>
      <SectionHeader title="Pregovori (posljednjih 40)" as="h3" />
      <MarketNegotiationsTab negotiations={detail.negotiations} timeline={detail.timeline} emptyText="Firma još nije pregovarala ni sa jednim kupcem." />
      {closedContracts.length > 0 ? (
        <GamePanel eyebrow="Ugovori" title={`Završeni i otkazani ugovori (${closedContracts.length})`} chamfered={false} className="procurement-contracts">
          {closedContracts.slice(0, 20).map((contract) => <ContractCard key={contract.id} contract={contract} timeline={detail.timeline} />)}
        </GamePanel>
      ) : null}
    </>
  );
}

export default CompanyContractsSection;
