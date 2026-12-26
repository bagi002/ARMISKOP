import { useState } from 'react';
import { Link } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { Chip, EmptyState, GameButton } from '../ui';
import { StateEducationLinks } from '../education/StateEducationCard';
import StateEducationDeskReport from '../education/StateEducationDeskReport';
import StateUniversityFocusDialog from '../education/StateUniversityFocusDialog';
import StatePeopleMetrics from './StatePeopleMetrics';
import StatePeoplePopulationBody from './StatePeoplePopulationBody';

// Kartica Narod na Komandnom stolu: pokazatelji sa trendom i dvije nezavisne ploče (REQ-SW-1311, REQ-SW-1333).
function StatePeopleDesk({
  simulationId, state, nationalities, education, cities = [], trends, risk,
  cityPanel, cityHref, canOpenCity, returnTo, selectedCityId, onSelectCity
}) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState ? ownsState(Number(state.id)) : true;
  const [isFocusOpen, setFocusOpen] = useState(false);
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
              selectedCityId={selectedCityId}
              onSelectCity={onSelectCity}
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
            {cityPanel}
          </header>
          <div className="ks-scroll ks-people-scroll" tabIndex={0} role="region" aria-label="Izvještaj o obrazovanju">
            {education ? <StateEducationDeskReport simulationId={simulationId} state={state} education={education} />
              : <EmptyState title="Izvještaj nije dostupan" />}
          </div>
          {education ? (
            <footer className="ks-people-links">
              <StateEducationLinks simulationId={simulationId} stateId={state.id}>
                {canEdit ? (
                  <GameButton disabled={!education.universityCount} title={education.universityCount ? undefined : 'Država nema univerzitet.'}
                    onClick={() => setFocusOpen(true)}>Usmjeri univerzitete</GameButton>
                ) : null}
              </StateEducationLinks>
            </footer>
          ) : null}
        </section>
      </div>
      {isFocusOpen ? <StateUniversityFocusDialog simulationId={simulationId} stateId={state.id} onClose={() => setFocusOpen(false)} /> : null}
    </div>
  );
}

export default StatePeopleDesk;
