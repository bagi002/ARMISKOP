import { listScenarioTargets } from '../../utils/mapScenarioDraftUi';
import MapEditorScenarioArmyCard from './MapEditorScenarioArmyCard';

// Korak Scenario (REQ-SW-607; nacionalnosti su poseban korak, REQ-SW-644): pocetne vojske po drzavi/clanici i udio budzeta clanica konfederacije.
function MapEditorScenarioStep({ draft }) {
  const targets = listScenarioTargets(draft.statesForSubmit);
  const confederations = draft.states
    .map((state, index) => ({ state, index }))
    .filter(({ state }) => state.type === 'confederation' && String(state.name ?? '').trim());

  const updateMemberContribution = (stateIndex, memberIndex, value) => {
    const state = draft.states[stateIndex];
    const memberStates = (state.memberStates ?? []).map((member, index) => (
      index === memberIndex ? { ...member, contributionPercent: value } : member
    ));
    draft.changeState(stateIndex, 'memberStates', memberStates);
  };

  return (
    <div className="me-scenario">
      <header className="me-scenario-intro">
        <h3>Scenario</h3>
        <p className="muted-text">
          Zadaj pocetne vojske partije. Prazna lista znaci drzavu bez vojske; ako nista ne zadajes, partija
          dobija podrazumijevanu vojsku. Detaljna KF pravila (UN, limit vojske) dolaze u narednom krugu — ovdje
          podesavas udio budzeta clanica.
        </p>
      </header>

      {confederations.length ? (
        <section className="me-scenario-kf" aria-label="Konfederacije">
          <h4>Udio budzeta clanica</h4>
          {confederations.map(({ state, index }) => (
            <article key={`kf-${index}`} className="me-scenario-card">
              <h3>{state.name}</h3>
              <div className="me-scenario-kf-grid">
                {(state.memberStates ?? [])
                  .filter((member) => String(member.name ?? '').trim())
                  .map((member, memberIndex) => (
                    <label key={`${member.name}-${memberIndex}`} className="me-field">
                      {member.name}
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={member.contributionPercent ?? ''}
                        onChange={(event) => updateMemberContribution(index, memberIndex, event.target.value)}
                      />
                    </label>
                  ))}
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <section className="me-scenario-armies-list" aria-label="Vojske po drzavi">
        <h4>Vojske</h4>
        {!targets.length ? (
          <p className="muted-text">Prvo unesi drzave u koraku Drzave.</p>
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
    </div>
  );
}

export default MapEditorScenarioStep;
