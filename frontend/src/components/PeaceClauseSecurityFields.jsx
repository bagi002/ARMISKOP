import { CategorySelect, DurationSelect, NumberField, ParticipantSelect } from './PeaceClauseControls';

function DisarmamentFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields">
      <ParticipantSelect label="Drzava koja se razoruzava" value={draft.participantId} participants={participants} onChange={(value) => update('participantId', value)} isBusy={isBusy} />
      <CategorySelect value={draft.category} onChange={(value) => update('category', value)} isBusy={isBusy} />
      <NumberField label="Uklanja se" suffix="% komada" min="1" max="100" value={draft.percent} onChange={(value) => update('percent', value)} isBusy={isBusy}
        hint="Komadi se uklanjaju odmah, srazmerno iz svih jedinica te kategorije." />
    </div>
  );
}

function ArmsLimitationFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields four-columns">
      <ParticipantSelect label="Drzava pod ogranicenjem" value={draft.participantId} participants={participants} onChange={(value) => update('participantId', value)} isBusy={isBusy} />
      <CategorySelect value={draft.category} onChange={(value) => update('category', value)} isBusy={isBusy} />
      <NumberField label="Najvise ukupno" suffix="komada" min="0" value={draft.maxQuantity} onChange={(value) => update('maxQuantity', value)} isBusy={isBusy}
        hint="Kupovina preko ove kolicine se odbija." />
      <DurationSelect value={draft.durationMonths} onChange={(value) => update('durationMonths', value)} isBusy={isBusy} />
    </div>
  );
}

function NonAggressionFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields">
      <ParticipantSelect label="Prva drzava" value={draft.firstParticipantId} participants={participants} onChange={(value) => update('firstParticipantId', value)} isBusy={isBusy} />
      <ParticipantSelect label="Druga drzava" value={draft.secondParticipantId} participants={participants} onChange={(value) => update('secondParticipantId', value)} isBusy={isBusy} />
      <DurationSelect value={draft.durationMonths} onChange={(value) => update('durationMonths', value)} isBusy={isBusy} />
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

function ConfederationTerritoryAssignFields({ draft, update, participants, confederationMembers, territoryMap, isBusy }) {
  const confederations = participants.filter((participant) => participant.participantType === 'confederation');
  const selected = confederations.find((participant) => Number(participant.id) === Number(draft.confederationParticipantId));
  const members = selected ? confederationMembers[selected.stateId] ?? [] : [];

  return (
    <div className="peace-clause-fields">
      <ParticipantSelect
        label="Konfederacija (federalni holder)"
        value={draft.confederationParticipantId}
        participants={confederations}
        onChange={(value) => update('confederationParticipantId', value)}
        isBusy={isBusy}
      />
      <ParticipantSelect
        label="Ucesnik primaoc"
        value={draft.toParticipantId}
        participants={participants}
        onChange={(value) => {
          update('toParticipantId', value);
          update('toStateId', '');
        }}
        isBusy={isBusy}
      />
      {members.length ? (
        <label>
          Ciljna republika (opciono, clanica)
          <select value={draft.toStateId} onChange={(event) => update('toStateId', event.target.value)} disabled={isBusy}>
            <option value="">Ucesnik primaoc</option>
            {members.map((member) => <option key={member.stateId} value={member.stateId}>{member.name}</option>)}
          </select>
        </label>
      ) : null}
      <label className="peace-clause-check">
        <input
          type="checkbox"
          checked={draft.recognize !== false}
          disabled={isBusy}
          onChange={(event) => update('recognize', event.target.checked)}
        />
        Odmah priznaj teritoriju
      </label>
      <p className="muted-text">
        Celije se biraju u koraku Teritorija / cetkom (lokalni izbor {draft.mapLocals?.length ?? 0}
        {territoryMap ? '' : '; mapa nije ucitana'}).
      </p>
    </div>
  );
}

export {
  ArmsLimitationFields,
  ConfederationFields,
  ConfederationTerritoryAssignFields,
  DisarmamentFields,
  NonAggressionFields
};
