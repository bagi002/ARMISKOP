import BattleTerritorialActorSelect from './BattleTerritorialActorSelect';
import { requiresTerritorialActor, resolveParticipantById, resolveTerritorialOptions } from '../utils/battleWizardUi';

function LeadingActorSelect({ label, candidates, value, onChange, isBusy }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy || candidates.length === 0}>
        <option value="">{candidates.length ? 'Izaberi aktera' : 'Nema aktivnih aktera'}</option>
        {candidates.map((participant) => (
          <option key={participant.id} value={participant.id}>
            {participant.stateName}
            {participant.participantType === 'confederation' ? ' (Konfederacija)' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function BattleWizardBasicsStep({ draft, war, sides, candidates, confederationMembers, attacker, onChange, isBusy }) {
  const defenderCandidates = attacker
    ? attacker.side === 'A'
      ? candidates.B
      : candidates.A
    : [...candidates.A, ...candidates.B];
  const defender = resolveParticipantById(sides, draft.defenderParticipantId);

  return (
    <div className="battle-wizard-panel">
      <label>
        Naziv bitke
        <input
          type="text"
          value={draft.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="npr. Bitka za severni prevoj"
          maxLength={120}
          autoFocus
          disabled={isBusy}
          required
        />
      </label>

      <div className="battle-wizard-fields">
        <LeadingActorSelect
          label={`Vodeci napadac (${war.sideAName} / ${war.sideBName})`}
          candidates={[...candidates.A, ...candidates.B]}
          value={draft.attackerParticipantId}
          onChange={(value) =>
            onChange({
              attackerParticipantId: value,
              attackerTerritorialStateId: '',
              attackerGroupIds: [],
              defenderGroupIds: []
            })
          }
          isBusy={isBusy}
        />
        <LeadingActorSelect
          label="Ciljana odbrambena strana"
          candidates={defenderCandidates}
          value={draft.defenderParticipantId}
          onChange={(value) =>
            onChange({ defenderParticipantId: value, defenderTerritorialStateId: '', defenderGroupIds: [] })
          }
          isBusy={isBusy}
        />
      </div>

      {requiresTerritorialActor(sides, draft.attackerParticipantId) ? (
        <BattleTerritorialActorSelect
          participant={attacker}
          options={resolveTerritorialOptions(sides, confederationMembers, draft.attackerParticipantId)}
          value={draft.attackerTerritorialStateId}
          onChange={(attackerTerritorialStateId) => onChange({ attackerTerritorialStateId })}
          isBusy={isBusy}
          roleLabel="napad"
        />
      ) : null}

      {requiresTerritorialActor(sides, draft.defenderParticipantId) ? (
        <BattleTerritorialActorSelect
          participant={defender}
          options={resolveTerritorialOptions(sides, confederationMembers, draft.defenderParticipantId)}
          value={draft.defenderTerritorialStateId}
          onChange={(defenderTerritorialStateId) => onChange({ defenderTerritorialStateId })}
          isBusy={isBusy}
          roleLabel="odbrana"
        />
      ) : null}

      <p className="war-modal-note">
        Vodeci akter moze biti obicna drzava ili konfederacija. Posto konfederacija nema sopstvenu teritoriju, za nju se
        bira clanica koja nosi cilj ili zaledje bitke; clanica koja ratuje protiv sopstvene konfederacije ne moze biti
        njen nosilac. Na strani konfederacije bore se samo vojske direktno pod njenom komandom.
      </p>
    </div>
  );
}

export default BattleWizardBasicsStep;
