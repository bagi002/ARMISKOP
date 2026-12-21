import {
  EQUAL_BULK_SHARES, MAX_RECOMMENDATION_NOTE, POT_DISPLAY, POT_OPTIONS,
  shortBlockedLabel, summarizeBulkRecipients, validateTargetDraft
} from '../../utils/confederationBudgetRequestUi';
import { KomandaSymbol } from '../komanda';
import { Chip, GameButton } from '../ui';

// Radni panel za slanje istovjetne budzetske preporuke svim spremnim republikama (REQ-SW-1346, Issue #856).
function ConfederationBudgetBulkPanel({
  members, selectedMember, canEdit, busy, draftPots, useCustomShares, draftShares, draftNote,
  onTogglePot, onToggleCustomShares, onShareChange, onSetShares, onNoteChange, onSendAll
}) {
  const { eligible, skipped } = summarizeBulkRecipients(members);
  const validation = validateTargetDraft(draftShares);
  const noteLength = (draftNote ?? '').length;
  const editable = canEdit && !busy;
  const sharesOk = !useCustomShares || validation.valid;
  const canSend = editable && eligible.length > 0 && draftPots.length > 0 && sharesOk && noteLength <= MAX_RECOMMENDATION_NOTE;
  const sendLabel = eligible.length === 1 ? 'Pošalji svima (1)' : `Pošalji svima (${eligible.length})`;

  return (
    <section className="ks-kf-rec-detail ks-kf-bulk-panel" aria-label="Istovjetna preporuka za sve republike">
      <header className="ks-kf-rec-detail-head">
        <div>
          <h3>Istovjetna preporuka svima</h3>
          <p className="ui-muted">
            Biće poslato: <strong>{eligible.length}</strong>
            {skipped.length ? ` · Preskočeno: ${skipped.length}` : ''}
          </p>
        </div>
        {editable ? (
          <div className="ks-kf-bulk-presets">
            {selectedMember ? (
              <GameButton size="small" onClick={() => onSetShares({ ...selectedMember.shares })}>
                Udio: {selectedMember.name}
              </GameButton>
            ) : null}
            <GameButton size="small" onClick={() => onSetShares({ ...EQUAL_BULK_SHARES })}>
              Po 20%
            </GameButton>
          </div>
        ) : null}
      </header>

      <div className="ks-kf-rec-scroll">
        <div className="ks-kf-bulk-recipients" aria-label="Primaoci i preskočene republike">
          {(members ?? []).map((member) => {
            const isBlocked = Boolean(member.blockedReason);
            return (
              <Chip
                key={member.stateId}
                tone={isBlocked ? 'neutral' : 'green'}
                title={member.blockedReason || `Doprinos ${member.contributionPercent}% — spremna za preporuku`}
              >
                {member.name}: {shortBlockedLabel(member)}
              </Chip>
            );
          })}
        </div>

        <fieldset className="ks-kf-rec-pots">
          <legend>Civilne kase za sve republike</legend>
          <div className="ks-kf-rec-pot-list">
            {POT_OPTIONS.map((option) => (
              <label key={option.key}>
                <input
                  type="checkbox"
                  checked={draftPots.includes(option.key)}
                  disabled={!editable}
                  aria-label={`Svima: ${option.label}`}
                  onChange={() => onTogglePot(option.key)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="ks-kf-bulk-shares-box">
          <label className="ks-kf-bulk-toggle">
            <input
              type="checkbox"
              checked={useCustomShares}
              disabled={!editable}
              onChange={(event) => onToggleCustomShares(event.target.checked)}
            />
            <span>Zadaj iste očekivane procente po svih 5 kasa za sve republike</span>
          </label>
          {useCustomShares ? (
            <>
              <div className="ks-kf-rec-table-wrap">
                <table className="ks-kf-rec-table">
                  <thead>
                    <tr>
                      <th>Kasa</th>
                      <th className="is-num">Očekivanje KF (isto svima)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {POT_DISPLAY.map((pot) => (
                      <tr key={pot.key}>
                        <td>
                          <span className={`ks-kf-pot-name is-${pot.tone}`}>
                            <KomandaSymbol name={pot.tone} />
                            <span>{pot.label}</span>
                          </span>
                        </td>
                        <td className="is-num">
                          <input
                            type="number" min="0" max="100" step="1"
                            value={draftShares?.[pot.key] ?? 0}
                            disabled={!editable}
                            aria-label={`Svima: očekivanje KF za ${pot.label}`}
                            onChange={(event) => onShareChange(pot.key, event.target.value)}
                          />
                          <span className="ks-kf-rec-unit">%</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="ks-kf-rec-sum">
                <span className={validation.valid ? 'is-ok' : 'is-bad'}>
                  Zbir očekivanja: <strong>{validation.total}%</strong>
                  {validation.valid ? ' (tačno)' : ` · ${validation.error}`}
                </span>
              </div>
            </>
          ) : (
            <p className="ui-muted ks-kf-rec-hint">
              Bez zadanih procenata, svaka republika dobija proporcionalnu preporuku iz svoje tekuće raspodjele.
            </p>
          )}
        </div>

        <label className="ks-kf-rec-note">
          <span>Zajednička smjernica / napomena ({noteLength}/{MAX_RECOMMENDATION_NOTE})</span>
          <textarea
            rows="2"
            maxLength={MAX_RECOMMENDATION_NOTE}
            value={draftNote}
            disabled={!editable}
            placeholder="Npr. prioritet u ovom ciklusu su pruge i fabrike u svim republikama."
            aria-label="Zajednička smjernica KF za sve republike"
            onChange={(event) => onNoteChange(event.target.value)}
          />
        </label>
      </div>

      <footer className="ks-kf-rec-actions">
        {!canEdit ? (
          <p className="ui-muted">Samo vlasnik konfederacije šalje preporuke.</p>
        ) : eligible.length === 0 ? (
          <p className="ks-kf-rec-blocked">Nijedna republika trenutno ne može primiti novu preporuku u ovom potezu.</p>
        ) : (
          <GameButton size="small" variant="primary" disabled={!canSend} onClick={onSendAll}>
            {sendLabel}
          </GameButton>
        )}
      </footer>
    </section>
  );
}

export default ConfederationBudgetBulkPanel;
