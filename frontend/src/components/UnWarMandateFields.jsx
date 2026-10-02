function resolveSideName(war, side) {
  return side === 'A' ? war.sideAName : war.sideBName;
}

// Mandat UN vojske kao odredba rezolucije (REQ-SW-203).
function UnWarMandateFields({ mandate, mandateWarOptions, onChange }) {
  const selectedWar = mandateWarOptions.find((war) => Number(war.warId) === Number(mandate.warId)) ?? null;
  const activeMandate = selectedWar?.activeMandate ?? null;

  if (mandateWarOptions.length === 0) {
    return <p className="muted-text">Trenutno nema aktivnih ratova za koje bi UN vojske mogle dobiti mandat.</p>;
  }

  return (
    <div className="un-form-grid">
      <label>
        Rat
        <select value={mandate.warId} onChange={(event) => onChange({ warId: event.target.value, side: '' })}>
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
          <select value={mandate.side} onChange={(event) => onChange({ side: event.target.value })}>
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
    </div>
  );
}

export default UnWarMandateFields;
