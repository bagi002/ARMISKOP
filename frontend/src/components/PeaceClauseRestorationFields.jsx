import { listStatelessStates } from '../utils/peaceTerritorySelectionUi';
import { ParticipantSelect } from './PeaceClauseControls';
import { TerritorialCarrierSelect } from './PeaceClauseTerritoryFields';
import PeaceRestorationMapPicker from './PeaceRestorationMapPicker';

// Odredba "Obnova drzave" (REQ-SW-221): davalac, drzava bez teritorije i celije na mapi.
function StateRestorationFields({ draft, update, participants, sides, confederationMembers, territoryMap, isBusy }) {
  const isReady = territoryMap?.map.status === 'ready';
  const candidates = isReady ? listStatelessStates(territoryMap.map.record.states, territoryMap.holders) : [];
  const donorStateId = isReady ? territoryMap.carrierOf(draft, 'from') : null;

  return (
    <>
      <div className="peace-clause-fields">
        <ParticipantSelect
          label="Davalac teritorije"
          value={draft.fromParticipantId}
          participants={participants}
          onChange={(value) => {
            update('fromParticipantId', value);
            update('fromTerritorialStateId', '');
            update('mapLocals', []);
          }}
          isBusy={isBusy}
        />
        <TerritorialCarrierSelect label="Članica koja daje teritoriju" participantId={draft.fromParticipantId}
          value={draft.fromTerritorialStateId} field="fromTerritorialStateId" update={update} sides={sides}
          confederationMembers={confederationMembers} isBusy={isBusy} />
        <label>
          Država koja se obnavlja
          <select value={draft.restoredStateId} onChange={(event) => {
            update('restoredStateId', event.target.value);
            update('restoredStateName', candidates.find((state) => String(state.id) === event.target.value)?.name ?? '');
          }} disabled={isBusy}>
            <option value="">Izaberi državu bez teritorije</option>
            {candidates.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
          </select>
        </label>
      </div>
      {isReady && candidates.length === 0 ? (
        <p className="so-note">Poslije ovog sporazuma nijedna država nije bez teritorije.</p>
      ) : null}
      {isReady
        ? <PeaceRestorationMapPicker draft={draft} update={update} territoryMap={territoryMap} donorStateId={donorStateId} isBusy={isBusy} />
        : <p className="so-note is-error" role="alert">Obnova države zahtijeva mapu simulacije.</p>}
    </>
  );
}

export default StateRestorationFields;
