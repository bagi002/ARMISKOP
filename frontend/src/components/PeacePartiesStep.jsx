import PeaceParticipantPicker from './PeaceParticipantPicker';

function PeacePartiesStep({ form, sideLabels, isBusy, onChanged }) {
  const { draft, activeParticipants, signatoryIds, toggleSignatory, exitingIds, toggleExiting, consequences } = form;

  return (
    <section className="peace-step-body">
      <PeaceParticipantPicker
        legend="Potpisnici"
        participants={form.crisis ? activeParticipants.filter(({ id }) => signatoryIds.includes(id)) : activeParticipants}
        selectedIds={signatoryIds}
        onToggle={(participantId) => {
          toggleSignatory(participantId);
          onChanged();
        }}
        isBusy={isBusy || Boolean(form.crisis)}
        sideLabels={sideLabels}
      />
      {draft.scope === 'partial' ? (
        <PeaceParticipantPicker
          legend="Učesnici koji izlaze iz rata"
          participants={activeParticipants}
          selectedIds={exitingIds}
          onToggle={(participantId) => {
            toggleExiting(participantId);
            onChanged();
          }}
          isBusy={isBusy}
          sideLabels={sideLabels}
        />
      ) : (
        <p className="so-note">
          {draft.scope === 'comprehensive'
            ? 'Sveobuhvatni sporazum izvodi sve aktivne učesnike iz rata.'
            : 'Prekid vatre ne izvodi učesnike iz rata.'}
        </p>
      )}
      {!consequences.hasBothSideSignatories ? <p className="so-note">Izaberi najmanje jednog potpisnika sa obje strane.</p> : null}
      {!consequences.isCeasefire && draft.scope === 'partial' && consequences.effectiveExitingIds.length === 0
        ? <p className="so-note">Djelimični sporazum mora izvesti bar jednog učesnika.</p>
        : null}
    </section>
  );
}

export default PeacePartiesStep;
