import CityInfrastructurePanel from '../CityInfrastructurePanel';
import CityBirthSharePanel from './CityBirthSharePanel';

// Kartica "Infrastruktura": nivo, privlacnost i panel "Odluke" sa cijenom ulaganja (REQ-SW-635)
// i udio rodjenih iz iste kase (REQ-SW-642).
function CityInfrastructureTab({ city, costs, stateBudget, isBusy, onInvest, birthScheme, payer, isBirthBusy, onInvestBirth }) {
  return (
    <div className="city-infra-tab">
      <CityInfrastructurePanel city={city} costs={costs} stateBudget={stateBudget} isBusy={isBusy} onInvest={onInvest} />
      <CityBirthSharePanel city={city} scheme={birthScheme} payer={payer} budget={stateBudget} isBusy={isBirthBusy} onInvest={onInvestBirth} />
    </div>
  );
}

export default CityInfrastructureTab;
