import CityInfrastructurePanel from '../CityInfrastructurePanel';
import CityBirthSharePanel from './CityBirthSharePanel';

// Kartica "Infrastruktura": nivo, privlacnost i panel "Odluke" sa cijenom ulaganja (REQ-SW-635)
// i udio rodjenih iz iste kase (REQ-SW-642).
function CityInfrastructureTab({ desk = false, city, costs, stateBudget, isBusy, onInvest, birthScheme, payer, isBirthBusy, onInvestBirth }) {
  const infrastructure = <CityInfrastructurePanel city={city} costs={costs} stateBudget={stateBudget} isBusy={isBusy} onInvest={onInvest} />;
  const birthShare = <CityBirthSharePanel city={city} scheme={birthScheme} payer={payer} budget={stateBudget} isBusy={isBirthBusy} onInvest={onInvestBirth} />;

  return (
    <div className="city-infra-tab">
      {desk ? (
        <>
          <section className="ks-plate ks-city-investment" aria-label="Infrastruktura i ulaganje" tabIndex={0}>{infrastructure}</section>
          {birthScheme ? <section className="ks-plate ks-city-investment" aria-label="Udio rođenih" tabIndex={0}>{birthShare}</section> : null}
        </>
      ) : <>{infrastructure}{birthShare}</>}
    </div>
  );
}

export default CityInfrastructureTab;
