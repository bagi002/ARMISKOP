import { Link } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { Chip, EmptyState } from '../ui';
import { StateEducationLinks } from '../education/StateEducationCard';
import StateEducationDeskReport from '../education/StateEducationDeskReport';
import StatePeopleMetrics from './StatePeopleMetrics';
import StatePeoplePopulationBody from './StatePeoplePopulationBody';

// Kartica Narod na Komandnom stolu: pokazatelji sa trendom i dvije nezavisne ploče (REQ-SW-1311, REQ-SW-1333).
function StatePeopleDesk({
  simulationId, state, nationalities, education, cities = [], trends, risk,
  universityAction, cityHref, canOpenCity, returnTo, selectedUniversityCityId, onSelectUniversityCity
}) {
  const capitalHref = state.capital && cityHref && (!canOpenCity || canOpenCity(state.capital.stateId ?? state.id))
    ? withReturnPath(cityHref(simulationId, state.capital.id, state.capital.stateId ?? state.id), returnTo)
    : '';

  return (
    <div className="ks-people-desk">
      <StatePeopleMetrics
        trends={trends}
        unemploymentPercent={state.unemploymentPercent}
        gdpRisk={Boolean(education?.gdp?.isRisk)}
        knowledgeRisk={Boolean(education?.knowledge?.isRisk)}
      />
      <div className="ks-people-work">
        <section className="ks-plate ks-people-pane" aria-labelledby="ks-population-heading">
          <header className="ks-people-head">
            <div className="ks-people-title">
              <h3 id="ks-population-heading">Stanovništvo</h3>
              {state.capital ? (
                <span className="ks-people-cap">
                  Glavni grad: {capitalHref ? <Link to={capitalHref}>{state.capital.name}</Link> : <strong>{state.capital.name}</strong>}
                </span>
              ) : null}
            </div>
          </header>
          <div className="ks-scroll ks-people-scroll" tabIndex={0} role="region" aria-label="Podaci o stanovništvu">
            <StatePeoplePopulationBody
              simulationId={simulationId}
              state={state}
              nationalities={nationalities}
              gdp={education?.gdp}
              cities={cities}
              cityHref={cityHref}
              canOpenCity={canOpenCity}
              returnTo={returnTo}
              selectedUniversityCityId={selectedUniversityCityId}
              onSelectUniversityCity={onSelectUniversityCity}
            />
          </div>
        </section>
        <section className="ks-plate ks-people-pane" aria-labelledby="ks-education-heading">
          <header className="ks-people-head">
            <div className="ks-people-title">
              <h3 id="ks-education-heading">Obrazovanje</h3>
              {education ? (
                <Chip tone={risk ? 'red' : 'green'}>{risk ? 'Rizik odliva mozgova' : 'Nema upozorenja na odliv'}</Chip>
              ) : null}
            </div>
            {universityAction}
          </header>
          <div className="ks-scroll ks-people-scroll" tabIndex={0} role="region" aria-label="Izvještaj o obrazovanju">
            {education ? <StateEducationDeskReport simulationId={simulationId} state={state} education={education} />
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
