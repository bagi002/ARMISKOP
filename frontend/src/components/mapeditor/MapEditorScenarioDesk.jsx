import { buildStatePicks, describeScenarioSetup, pickedStateIndex, resolvePick } from '../../utils/mapEditorDeskUi';
import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import MapEditorScenarioArmyCard from './MapEditorScenarioArmyCard';
import MapEditorScenarioColorsCard from './MapEditorScenarioColorsCard';
import MapEditorScenarioContributions from './MapEditorScenarioContributions';
import MapEditorScenarioGoalsCard from './MapEditorScenarioGoalsCard';
import MapEditorScenarioNamesCard from './MapEditorScenarioNamesCard';
import MapEditorStatePicker from './MapEditorStatePicker';

// Korak Scenario u Komandnom stolu (REQ-SW-1461): izabrana država ima vojske, promjene imena i boje i doprinose u jednoj
// ploči, a ciljeve sa rasporedom po godinama u drugoj.
function MapEditorScenarioDesk({ draft, pick, onPick }) {
  const picks = buildStatePicks(draft.states, draft.statesForSubmit);
  const target = resolvePick(picks, pick);
  const card = { target, scenario: draft.scenario, onScenarioChange: draft.setScenario };
  const stateIndex = target ? pickedStateIndex(target.key) : 0;
  return (
    <div className="ks-me-desk is-scenario">
      <MapEditorStatePicker picks={picks} selected={target} onSelect={onPick} draft={draft} label="Države scenarija"
        factOf={(entry) => ({ text: describeScenarioSetup(draft.scenario, entry) })} />
      <section className="ks-plate ks-me-detail me-scenario" aria-label="Vojske, imena i boja">
        <p className="muted-text">
          Zadaj početne vojske partije. Prazna lista znači državu bez vojske; ako ništa ne zadaješ, partija
          dobija podrazumijevanu vojsku.
        </p>
        {target ? (
          <>
            <MapEditorScenarioArmyCard key={`army-${target.key}`} {...card} />
            {target.kind === 'confederation' ? (
              <MapEditorScenarioContributions draft={draft} state={draft.states[stateIndex]} index={stateIndex}
                title={`Doprinosi članica (${CONTRIBUTION_BASIS_LABEL})`} />
            ) : null}
            <MapEditorScenarioNamesCard key={`names-${target.key}`} {...card} startYear={draft.startYear} title="Promjena imena" />
            <MapEditorScenarioColorsCard key={`colors-${target.key}`} {...card} startYear={draft.startYear} title="Promjena boje" />
          </>
        ) : <p className="ui-muted">Prvo unesi države u koraku Države.</p>}
      </section>
      <section className="ks-plate ks-me-detail me-scenario" aria-label="Nacionalni ciljevi">
        <p className="muted-text">Nacionalni ciljevi usmjeravaju AI blago; igrači ih ne vide u partiji.</p>
        {target ? <MapEditorScenarioGoalsCard key={target.key} {...card} draft={draft} title="Nacionalni ciljevi (AI)" /> : null}
      </section>
    </div>
  );
}

export default MapEditorScenarioDesk;
