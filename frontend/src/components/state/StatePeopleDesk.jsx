import { Chip, EmptyState } from '../ui';
import StateEducationCard, { StateEducationLinks } from '../education/StateEducationCard';
import { StatePeoplePanel } from './StateSidePanels';

function StatePeopleDesk({ simulationId, state, nationalities, education, trends, risk, universityAction }) {
  return (
    <div className="ks-people-desk">
      <dl className="ks-plate ks-people-metrics" aria-label="Pokazatelji stanovništva i obrazovanja">
        {trends.map((trend) => (
          <div key={trend.key}>
            <dt>{trend.label}</dt>
            <dd><strong>{trend.value}</strong><small>{trend.hint}</small></dd>
          </div>
        ))}
      </dl>
      <div className="ks-people-work">
        <section className="ks-plate ks-people-pane" aria-labelledby="ks-population-heading">
          <header className="ks-people-head"><h3 id="ks-population-heading">Stanovništvo</h3></header>
          <div className="ks-scroll ks-people-scroll" tabIndex={0} role="region" aria-label="Podaci o stanovništvu">
            <StatePeoplePanel simulationId={simulationId} state={state} nationalities={nationalities} gdp={education?.gdp} embedded />
          </div>
        </section>
        <section className="ks-plate ks-people-pane" aria-labelledby="ks-education-heading">
          <header className="ks-people-head">
            <div className="ks-people-title">
              <h3 id="ks-education-heading">Obrazovanje</h3>
              {education ? (
                <Chip tone={risk ? 'red' : 'neutral'}>{risk ? 'Rizik odliva mozgova' : 'Nema upozorenja na odliv'}</Chip>
              ) : null}
            </div>
            {universityAction}
          </header>
          <div className="ks-scroll ks-people-scroll" tabIndex={0} role="region" aria-label="Izvještaj o obrazovanju">
            {education ? <StateEducationCard simulationId={simulationId} stateId={state.id} education={education} embedded />
              : <EmptyState title="Izvještaj nije dostupan" />}
          </div>
          {education ? (
            <footer className="ks-people-links"><StateEducationLinks simulationId={simulationId} stateId={state.id} /></footer>
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default StatePeopleDesk;
