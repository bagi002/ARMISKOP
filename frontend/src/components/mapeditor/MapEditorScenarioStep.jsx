import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { listScenarioTargets } from '../../utils/mapScenarioDraftUi';
import MapEditorScenarioArmyCard from './MapEditorScenarioArmyCard';
import MapEditorScenarioContributions from './MapEditorScenarioContributions';
import MapEditorScenarioGoalsCard from './MapEditorScenarioGoalsCard';
import MapEditorScenarioNamesCard from './MapEditorScenarioNamesCard';
import MapEditorScenarioColorsCard from './MapEditorScenarioColorsCard';

// Korak Scenario (REQ-SW-607; nacionalnosti su poseban korak, REQ-SW-644): pocetne vojske po drzavi/clanici,
// doprinosi clanica konfederacije i nacionalni ciljevi (REQ-SW-687).
function MapEditorScenarioStep({ draft }) {
  const targets = listScenarioTargets(draft.statesForSubmit);
  const confederations = draft.states
    .map((state, index) => ({ state, index }))
    .filter(({ state }) => state.type === 'confederation' && String(state.name ?? '').trim());

  return (
    <div className="me-scenario">
      <header className="me-scenario-intro">
        <h3>Scenario</h3>
        <p className="muted-text">
          Zadaj početne vojske partije. Prazna lista znači državu bez vojske; ako ništa ne zadaješ, partija
          dobija podrazumijevanu vojsku. Nacionalni ciljevi usmjeravaju AI blago; igrači ih ne vide u partiji.
        </p>
      </header>

      {confederations.length ? (
        <section className="me-scenario-kf" aria-label="Konfederacije">
          <h4>Doprinosi članica ({CONTRIBUTION_BASIS_LABEL})</h4>
          {confederations.map(({ state, index }) => (
            <MapEditorScenarioContributions key={`kf-${index}`} draft={draft} state={state} index={index} />
          ))}
        </section>
      ) : null}

      <section className="me-scenario-armies-list" aria-label="Vojske po državi">
        <h4>Vojske</h4>
        {!targets.length ? (
          <p className="muted-text">Prvo unesi države u koraku Države.</p>
        ) : (
          targets.map((target) => (
            <MapEditorScenarioArmyCard
              key={target.name}
              target={target}
              scenario={draft.scenario}
              onScenarioChange={draft.setScenario}
            />
          ))
        )}
      </section>

      <section className="me-scenario-goals-list" aria-label="Nacionalni ciljevi">
        <h4>Nacionalni ciljevi (AI)</h4>
        {!targets.length ? (
          <p className="muted-text">Prvo unesi države u koraku Države.</p>
        ) : (
          targets.map((target) => (
            <MapEditorScenarioGoalsCard
              key={`goals-${target.name}`}
              target={target}
              draft={draft}
              scenario={draft.scenario}
              onScenarioChange={draft.setScenario}
            />
          ))
        )}
      </section>

      <section className="me-scenario-goals-list" aria-label="Istorijska imena država">
        <h4>Promjena imena</h4>
        {targets.map((target) => (
          <MapEditorScenarioNamesCard key={`names-${target.name}`} target={target} scenario={draft.scenario}
            startYear={draft.startYear} onScenarioChange={draft.setScenario} />
        ))}
      </section>

      <section className="me-scenario-goals-list" aria-label="Promjena boje država">
        <h4>Promjena boje</h4>
        {targets.map((target) => (
          <MapEditorScenarioColorsCard key={`colors-${target.name}`} target={target} scenario={draft.scenario}
            startYear={draft.startYear} onScenarioChange={draft.setScenario} />
        ))}
      </section>
    </div>
  );
}

export default MapEditorScenarioStep;
