import { useState } from 'react';
import { PERSONNEL_LIMITS, isValidPersonnel, resolveDefaultPersonnel } from '../../../../shared/weapons/unitFormationPolicy.js';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { GameButton } from '../ui';


function clampPersonnel(value) {
  return Math.min(PERSONNEL_LIMITS.max, Math.max(PERSONNEL_LIMITS.min, Math.round(value)));
}

// Brza izmjena broja ljudi jedinice u Rasporedu (REQ-SW-467): polje, precice i cuvanje bez modala. Glavna radnja ploce ostaje popuna (REQ-SW-1503).
function ArmyUnitPersonnelEditor({ unit, onSave }) {
  const current = Number(unit.personnel ?? 0);
  const [draft, setDraft] = useState(String(current));
  const [isSaving, setIsSaving] = useState(false);
  const formation = resolveDefaultPersonnel(unit.unitType);
  const rifles = Number(unit.smallArmsCount ?? 0);
  const value = Number(draft);
  const isValid = isValidPersonnel(draft);
  const isChanged = isValid && value !== current;

  const shift = (delta) => setDraft(String(clampPersonnel((Number.isFinite(value) ? value : current) + delta)));
  const save = async () => {
    if (!isChanged) return;
    setIsSaving(true);
    try {
      await onSave(unit, value);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="army-personnel-editor">
      <label htmlFor={`personnel-${unit.id}`}>Ljudstvo</label>
      <GameButton size="small" variant="ghost" onClick={() => shift(-50)} disabled={isSaving} aria-label="Manje 50 ljudi">−50</GameButton>
      <input
        id={`personnel-${unit.id}`}
        type="number"
        min={PERSONNEL_LIMITS.min}
        max={PERSONNEL_LIMITS.max}
        step="10"
        value={draft}
        disabled={isSaving}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') save(); }}
      />
      <GameButton size="small" variant="ghost" onClick={() => shift(50)} disabled={isSaving} aria-label="Više 50 ljudi">+50</GameButton>
      <GameButton size="small" onClick={save} busy={isSaving} busyLabel="Čuvanje…" disabled={!isChanged}>
        Sačuvaj
      </GameButton>
      <GameButton size="small" variant="ghost" onClick={() => setDraft(String(formation))} disabled={isSaving} title="Veličina po formaciji tipa jedinice">
        Formacija {formatRoundedNumber(formation)}
      </GameButton>
      {rifles >= PERSONNEL_LIMITS.min ? (
        <GameButton size="small" variant="ghost" onClick={() => setDraft(String(clampPersonnel(rifles)))} disabled={isSaving} title="Koliko ljudi ima puške u jedinici">
          Po puškama {formatRoundedNumber(clampPersonnel(rifles))}
        </GameButton>
      ) : null}
      {!isValid ? (
        <span className="form-message error">{PERSONNEL_LIMITS.min}-{formatRoundedNumber(PERSONNEL_LIMITS.max)} ljudi</span>
      ) : null}
    </div>
  );
}

export default ArmyUnitPersonnelEditor;
