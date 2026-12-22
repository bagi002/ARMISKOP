import { requiresTerritorialActor, resolveTerritorialOptions } from '../utils/battleTerritorialActorUi';
import { DurationSelect, NumberField, ParticipantSelect } from './PeaceClauseControls';
import PeaceTransferMapPicker from './PeaceTransferMapPicker';
import PeaceZoneCellPicker from './PeaceZoneCellPicker';

function TerritorialCarrierSelect({ label, participantId, value, field, update, sides, confederationMembers, isBusy }) {
  if (!sides || !requiresTerritorialActor(sides, participantId)) return null;
  const options = resolveTerritorialOptions(sides, confederationMembers, participantId);

  return (
    <label>
      {label}
      <select value={value} onChange={(event) => update(field, event.target.value)} disabled={isBusy}>
        <option value="">Izaberi članicu</option>
        {options.map((member) => (
          <option key={member.stateId} value={member.stateId} disabled={member.isEnemy}>
            {member.name}{member.isEnemy ? ' - suprotna strana rata' : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function TerritoryFields({ draft, update, participants, sides, confederationMembers, territoryMap, isBusy }) {
  const resetSelection = () => {
    update('mapLocals', []);
    update('mapAnchor', null);
  };
  const actor = (role, label, carrierLabel) => {
    const participantField = `${role}ParticipantId`;
    const carrierField = `${role}TerritorialStateId`;
    return (
      <>
        <ParticipantSelect
          label={label}
          value={draft[participantField]}
          participants={participants}
          onChange={(value) => {
            update(participantField, value);
            update(carrierField, '');
            resetSelection();
          }}
          isBusy={isBusy}
        />
        <TerritorialCarrierSelect label={carrierLabel} participantId={draft[participantField]} value={draft[carrierField]}
          field={carrierField} update={update} sides={sides} confederationMembers={confederationMembers} isBusy={isBusy} />
      </>
    );
  };

  return (
    <>
      <div className="peace-clause-fields">
        {actor('from', 'Davalac teritorije', 'Članica koja daje teritoriju')}
        {actor('to', 'Primalac teritorije', 'Članica koja prima teritoriju')}
        {draft.selectionMode !== 'cells' ? (
          <NumberField label="Količina" suffix="km²" min="1" value={draft.amountKm2} onChange={(value) => update('amountKm2', value)} isBusy={isBusy} />
        ) : null}
      </div>
      {territoryMap?.map.status === 'ready' ? (
        <PeaceTransferMapPicker
          draft={draft}
          update={update}
          map={territoryMap.map}
          holders={territoryMap.holders}
          officials={territoryMap.officials}
          reserved={territoryMap.reserved}
          participants={territoryMap.participants}
          fromStateId={territoryMap.carrierOf(draft, 'from')}
          toStateId={territoryMap.carrierOf(draft, 'to')}
          clauseLocals={territoryMap.clauseLocals}
          isBusy={isBusy}
        />
      ) : null}
    </>
  );
}

function TerritoryRestorationFields() {
  return (
    <p className="so-note">
      Sistem će vratiti neto teritorijalne promjene nastale u ovom ratu do potpisivanja, uključujući završene bitke,
      ranije mirovne prenose i već priznate zone. Za okupirane zone ovog sporazuma koristi korak Teritorija.
    </p>
  );
}

function DemilitarizedZoneFields({ draft, update, territoryMap, isBusy }) {
  return (
    <>
      <div className="peace-clause-fields">
        <DurationSelect label="Trajanje zone" value={draft.durationMonths} onChange={(value) => update('durationMonths', value)} isBusy={isBusy} />
      </div>
      {territoryMap?.map.status === 'ready'
        ? <PeaceZoneCellPicker draft={draft} update={update} territoryMap={territoryMap} isBusy={isBusy} />
        : <p className="so-note is-error" role="alert">Demilitarizovana zona zahtijeva mapu simulacije.</p>}
    </>
  );
}

export { DemilitarizedZoneFields, TerritorialCarrierSelect, TerritoryFields, TerritoryRestorationFields };
