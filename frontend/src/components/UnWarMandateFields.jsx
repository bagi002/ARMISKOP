function resolveSideName(war, side) {
  return side === 'A' ? war.sideAName : war.sideBName;
}

function UnWarMandateFields({ draft, mandateWarOptions, onDraftChange }) {
  const selectedWar = mandateWarOptions.find((war) => Number(war.warId) === Number(draft.warMandateWarId)) ?? null;
  const activeMandate = selectedWar?.activeMandate ?? null;

  if (mandateWarOptions.length === 0) {
    return <p className="muted-text">Trenutno nema aktivnih ratova za koje bi UN vojske mogle dobiti mandat.</p>;
  }

  return (
    <>
      <label>
        Rat
        <select
          value={draft.warMandateWarId}
          onChange={(event) => onDraftChange({ ...draft, warMandateWarId: event.target.value, warMandateSide: '' })}
        >
          <option value="">Izaberi aktivan rat</option>
          {mandateWarOptions.map((war) => (
            <option key={war.warId} value={war.warId}>
              {war.warName}
            </option>
          ))}
        </select>
      </label>

      {selectedWar ? (
        <label>
          Strana koju UN vojske podrzavaju
          <select
            value={draft.warMandateSide}
            onChange={(event) => onDraftChange({ ...draft, warMandateSide: event.target.value })}
          >
            <option value="">Izaberi stranu</option>
            {['A', 'B'].map((side) => (
              <option key={side} value={side} disabled={activeMandate?.side === side}>
                Strana {side}: {resolveSideName(selectedWar, side)}
                {activeMandate?.side === side ? ' (mandat vec vazi)' : ''}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {activeMandate ? (
        <p className="muted-text un-war-mandate-note">
          Vazeci mandat: rezolucija #{activeMandate.resolutionNumber} za stranu {activeMandate.side} (
          {resolveSideName(selectedWar, activeMandate.side)}). Usvajanjem novog mandata on prestaje da vazi.
        </p>
      ) : null}
    </>
  );
}

export default UnWarMandateFields;
