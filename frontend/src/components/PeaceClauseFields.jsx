import { requiresTerritorialActor, resolveTerritorialOptions } from '../utils/battleTerritorialActorUi';

function ParticipantSelect({ label, value, participants, onChange, isBusy }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={isBusy}>
        <option value="">Izaberi aktera</option>
        {participants.map((participant) => (
          <option key={participant.id} value={participant.id}>{participant.stateName}</option>
        ))}
      </select>
    </label>
  );
}

function GeneralFields({ draft, update, isBusy }) {
  return (
    <div className="peace-clause-fields">
      <label>
        Naslov odredbe
        <input value={draft.title} maxLength={120} onChange={(event) => update('title', event.target.value)} disabled={isBusy} />
      </label>
      <label>
        Tekst odredbe
        <textarea value={draft.description} maxLength={1000} rows={2} onChange={(event) => update('description', event.target.value)} disabled={isBusy} />
      </label>
    </div>
  );
}

function TerritorialCarrierSelect({ label, participantId, value, field, update, sides, confederationMembers, isBusy }) {
  if (!sides || !requiresTerritorialActor(sides, participantId)) return null;
  const options = resolveTerritorialOptions(sides, confederationMembers, participantId);

  return (
    <label>
      {label}
      <select value={value} onChange={(event) => update(field, event.target.value)} disabled={isBusy}>
        <option value="">Izaberi clanicu</option>
        {options.map((member) => (
          <option key={member.stateId} value={member.stateId} disabled={member.isEnemy}>
            {member.name}{member.isEnemy ? ' - suprotna strana rata' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function TerritoryFields({ draft, update, participants, sides, confederationMembers, isBusy }) {
  return (
    <div className="peace-clause-fields">
      <ParticipantSelect
        label="Davalac teritorije"
        value={draft.fromParticipantId}
        participants={participants}
        onChange={(value) => {
          update('fromParticipantId', value);
          update('fromTerritorialStateId', '');
        }}
        isBusy={isBusy}
      />
      <TerritorialCarrierSelect
        label="Clanica koja daje teritoriju"
        participantId={draft.fromParticipantId}
        value={draft.fromTerritorialStateId}
        field="fromTerritorialStateId"
        update={update}
        sides={sides}
        confederationMembers={confederationMembers}
        isBusy={isBusy}
      />
      <ParticipantSelect
        label="Primalac teritorije"
        value={draft.toParticipantId}
        participants={participants}
        onChange={(value) => {
          update('toParticipantId', value);
          update('toTerritorialStateId', '');
        }}
        isBusy={isBusy}
      />
      <TerritorialCarrierSelect
        label="Clanica koja prima teritoriju"
        participantId={draft.toParticipantId}
        value={draft.toTerritorialStateId}
        field="toTerritorialStateId"
        update={update}
        sides={sides}
        confederationMembers={confederationMembers}
        isBusy={isBusy}
      />
      <label>
        Kolicina (km2)
        <input type="number" min="1" step="1" value={draft.amountKm2} onChange={(event) => update('amountKm2', event.target.value)} disabled={isBusy} />
      </label>
    </div>
  );
}

function TerritoryRestorationFields() {
  return (
    <p className="war-modal-note">
      Sistem ce vratiti neto teritorijalne promene nastale u ovom ratu do potpisivanja,
      ukljucujuci zavrsene bitke i ranije mirovne prenose.
    </p>
  );
}

function ReparationFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields four-columns">
      <ParticipantSelect label="Duznik" value={draft.debtorParticipantId} participants={participants} onChange={(value) => update('debtorParticipantId', value)} isBusy={isBusy} />
      <ParticipantSelect label="Poverilac" value={draft.creditorParticipantId} participants={participants} onChange={(value) => update('creditorParticipantId', value)} isBusy={isBusy} />
      <label>
        Ukupan iznos (EUR)
        <input type="number" min="0.01" step="0.01" value={draft.totalAmount} onChange={(event) => update('totalAmount', event.target.value)} disabled={isBusy} />
      </label>
      <label>
        Broj rata
        <input type="number" min="1" max="120" step="1" value={draft.installmentCount} onChange={(event) => update('installmentCount', event.target.value)} disabled={isBusy} />
      </label>
    </div>
  );
}

function ConfederationFields({ draft, update, participants, confederationMembers, isBusy }) {
  const confederations = participants.filter((participant) => participant.participantType === 'confederation');
  const selected = confederations.find((participant) => Number(participant.id) === Number(draft.confederationParticipantId));
  const members = selected ? confederationMembers[selected.stateId] ?? [] : [];

  return (
    <div className="peace-clause-fields">
      <ParticipantSelect
        label="Konfederacija"
        value={draft.confederationParticipantId}
        participants={confederations}
        onChange={(value) => {
          update('confederationParticipantId', value);
          update('memberStateId', '');
        }}
        isBusy={isBusy}
      />
      <label>
        Clanica koja istupa
        <select value={draft.memberStateId} onChange={(event) => update('memberStateId', event.target.value)} disabled={isBusy || !selected}>
          <option value="">Izaberi clanicu</option>
          {members.map((member) => <option key={member.stateId} value={member.stateId}>{member.name}</option>)}
        </select>
      </label>
    </div>
  );
}

function PeaceClauseFields(props) {
  if (props.draft.type === 'general') return <GeneralFields {...props} />;
  if (props.draft.type === 'territory_transfer') return <TerritoryFields {...props} />;
  if (props.draft.type === 'territory_restoration') return <TerritoryRestorationFields />;
  if (props.draft.type === 'reparation') return <ReparationFields {...props} />;
  return <ConfederationFields {...props} />;
}

export default PeaceClauseFields;
