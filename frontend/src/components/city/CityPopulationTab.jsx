import CityInfrastructurePanel from '../CityInfrastructurePanel';
import NationalityCard from '../NationalityCard';
import CityBirthSharePanel from './CityBirthSharePanel';
import CityFlowCard from './CityFlowCard';

// Kartica "Stanovništvo" (REQ-SW-1583): sastav, kretanje i udio rođenih, pa infrastruktura sa ulaganjem.
function CityPopulationTab({ city, nationalities, footnote, costs, fund, isBusy, onInvest, birthScheme, payer, isBirthBusy, onInvestBirth }) {
  return (
    <div className="ks-city-population">
      <section className="ks-plate" aria-label="Sastav stanovništva" tabIndex={0}>
        <NationalityCard variant="embedded" nationalities={nationalities} homeLabel="domaći" />
      </section>
      <section className="ks-plate" aria-label="Kretanje i udio rođenih" tabIndex={0}>
        <CityFlowCard city={city} footnote={footnote} />
        {birthScheme ? (
          <CityBirthSharePanel city={city} scheme={birthScheme} payer={payer} budget={fund.amount} isBusy={isBirthBusy} onInvest={onInvestBirth} />
        ) : null}
      </section>
      <section className="ks-plate" aria-label="Infrastruktura i ulaganje" tabIndex={0}>
        <CityInfrastructurePanel city={city} costs={costs} fund={fund} isBusy={isBusy} onInvest={onInvest} outcomeOnly />
      </section>
    </div>
  );
}

export default CityPopulationTab;
