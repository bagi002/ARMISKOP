import { formatEur } from '../../utils/cityEconomyUi';
import {
  MAX_RECOMMENDATION_NOTE, POT_DISPLAY, POT_OPTIONS, describeCompliance, describeMemberResors,
  describeRecommendationChanges, describeStatus, formatShareDelta, validateTargetDraft
} from '../../utils/confederationBudgetRequestUi';
import { KomandaSymbol } from '../komanda';
import { Chip, GameButton } from '../ui';

// Radni panel izabrane republike na kartici Budzetske preporuke KF (REQ-SW-1344, REQ-SW-1347):
// zaglavlje sa resorima, skrolabilno tijelo (tabela 5 kasa, civilne kase, smjernica) i fiksna donja traka radnje.
function ConfederationBudgetMemberPanel({
  member, simulationId, stateId, canEdit, busy, draftPots, draftShares, draftNote,
  onTogglePot, onShareChange, onResetShares, onCopyToAll, onNoteChange, onSend
}) {
  if (!member) {
    return (
      <div className="ks-kf-rec-detail is-empty">
        <p className="ui-muted">Izaberi republiku sa lijeve strane da vidiš njeno stvarno ulaganje i pošalješ preporuku.</p>
      </div>
    );
  }
  const spending = member.spending ?? { byPot: {}, shares: {}, balances: {}, total: 0, turnCount: 0 };
  const validation = validateTargetDraft(draftShares);
  const resors = describeMemberResors(member);
  const status = describeStatus(member.latest);
  const compliance = describeCompliance(member.latest);
  const rulesHref = `/simulations/${simulationId}/states/${stateId}?tab=economy&view=confederation&kfEconomy=rules&kfMember=${member.stateId}`;
  const blocked = Boolean(member.blockedReason);
  const editable = canEdit && !blocked && !busy;
  const noteLength = (draftNote ?? '').length;
  const canSend = editable && draftPots.length > 0 && validation.valid && noteLength <= MAX_RECOMMENDATION_NOTE;
  const windowLabel = spending.turnCount > 0
    ? `stvarno uloženo · ${spending.turnCount} ${spending.turnCount === 1 ? 'potez' : 'poteza'} (${spending.fromTurn}–${spending.toTurn})`
    : 'nema evidentirane potrošnje';

  return (
    <section className="ks-kf-rec-detail" aria-label={`Plan i ulaganje za ${member.name}`}>
      <header className="ks-kf-rec-detail-head">
        <div>
          <h3>{member.name}</h3>
          <p className="ui-muted">Doprinos KF: {member.contributionPercent}% · zadržava {Math.round((member.memberDelegated ?? 0) * 100)}%</p>
        </div>
        <GameButton size="small" to={rulesHref}>Pravila resora</GameButton>
      </header>

      <div className="ks-kf-rec-scroll">
        <div className="ks-kf-rec-resors" aria-label="Resori kojima republika trenutno upravlja">
          <span className="ks-kf-rec-label">Resori:</span>
          {resors.map((item) => <Chip key={item.key} tone={item.tone}>{item.label}</Chip>)}
        </div>

        <div className="ks-kf-rec-table-wrap">
          <table className="ks-kf-rec-table">
            <caption>Raspodjela i {windowLabel}</caption>
            <thead>
              <tr>
                <th>Kasa</th>
                <th className="is-num">Stanje</th>
                <th className="is-num">Uloženo</th>
                <th className="is-num">Važi sada</th>
                <th className="is-num">Nacrt KF</th>
                <th className="is-num">Razlika</th>
              </tr>
            </thead>
            <tbody>
              {POT_DISPLAY.map((pot) => {
                const current = Number(member.shares?.[pot.key] ?? 0);
                const target = Number(draftShares?.[pot.key] ?? 0);
                const delta = target - current;
                const spent = Number(spending.byPot?.[pot.key] ?? 0);
                const spentShare = Number(spending.shares?.[pot.key] ?? 0);
                const balance = Number(spending.balances?.[pot.key] ?? 0);
                return (
                  <tr key={pot.key} className={delta !== 0 ? 'is-changed' : undefined}>
                    <td>
                      <span className={`ks-kf-pot-name is-${pot.tone}`}>
                        <KomandaSymbol name={pot.tone} />
                        <span>{pot.label}</span>
                      </span>
                    </td>
                    <td className="is-num">{formatEur(balance)}</td>
                    <td className="is-num ks-kf-rec-spent">
                      <span>{formatEur(spent)}</span>
                      <small>{spending.total > 0 ? `${spentShare}%` : '—'}</small>
                      <span className="ks-kf-spent-bar" aria-hidden="true">
                        <span className={`is-${pot.tone}`} style={{ width: `${Math.min(100, spentShare)}%` }} />
                      </span>
                    </td>
                    <td className="is-num">{current}%</td>
                    <td className="is-num">
                      <input
                        className={delta !== 0 ? 'is-draft-changed' : undefined}
                        type="number" min="0" max="100" step="1"
                        value={draftShares?.[pot.key] ?? 0}
                        disabled={!editable}
                        aria-label={`${member.name}: očekivanje KF za ${pot.label}`}
                        onChange={(event) => onShareChange(pot.key, event.target.value)}
                      />
                      <span className="ks-kf-rec-unit">%</span>
                    </td>
                    <td className={`is-num ks-kf-rec-delta ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`}>
                      {formatShareDelta(delta)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="ks-kf-rec-sum">
          <span className={validation.valid ? 'is-ok' : 'is-bad'}>
            Zbir očekivanja: <strong>{validation.total}%</strong>
            {validation.valid ? ' (tačno)' : ` · ${validation.error}`}
          </span>
          <div className="ks-kf-rec-sum-actions">
            {editable ? <GameButton size="small" onClick={onResetShares}>Vrati tekuće</GameButton> : null}
            {canEdit && onCopyToAll ? (
              <GameButton size="small" onClick={onCopyToAll}>Kopiraj u „Svima isto“</GameButton>
            ) : null}
          </div>
        </div>

        <div className="ks-kf-rec-controls">
          <fieldset className="ks-kf-rec-pots">
            <legend>Civilne kase (* preporučeno)</legend>
            <div className="ks-kf-rec-pot-list">
              {POT_OPTIONS.map((option) => (
                <label key={option.key} title={option.key === 'education' ? member.education?.note : undefined}>
                  <input type="checkbox" checked={draftPots.includes(option.key)}
                    disabled={!editable} aria-label={`${member.name}: ${option.label}`}
                    onChange={() => onTogglePot(option.key)} />
                  <span>{option.label}{member.recommendedPots?.includes(option.key) ? ' *' : ''}</span>
                </label>
              ))}
            </div>
            {member.education?.note ? <p className="ui-muted ks-kf-rec-hint">Obrazovanje: {member.education.note}.</p> : null}
          </fieldset>

          <label className="ks-kf-rec-note">
            <span>Smjernica republici ({noteLength}/{MAX_RECOMMENDATION_NOTE})</span>
            <textarea
              rows="3"
              maxLength={MAX_RECOMMENDATION_NOTE}
              value={draftNote}
              disabled={!editable}
              placeholder="Npr. prioritet su pruge i prvi univerzitet; odbranu preuzima KF."
              aria-label={`Smjernica KF za ${member.name}`}
              onChange={(event) => onNoteChange(event.target.value)}
            />
          </label>
        </div>

        {member.latest ? (
          <div className="ks-kf-rec-latest">
            <div className="budget-request-compliance">
              <span className="ks-kf-rec-label">Posljednja:</span>
              <Chip tone={status.tone}>Potez {member.latest.createdTurn}</Chip>
              {member.latest.customShares ? <Chip tone="gold">Zadato ručno</Chip> : null}
              <Chip tone={compliance.tone} title={compliance.hint}>{compliance.label}</Chip>
            </div>
            {member.latest.rows?.length ? <p className="ui-muted">{describeRecommendationChanges(member.latest.rows)}</p> : null}
            {member.latest.note ? <p className="ks-kf-rec-latest-note">Smjernica: {member.latest.note}</p> : null}
          </div>
        ) : null}
      </div>

      <footer className="ks-kf-rec-actions">
        {member.blockedReason
          ? <p className="ks-kf-rec-blocked">{member.blockedReason}</p>
          : canEdit ? (
            <GameButton size="small" variant="primary" disabled={!canSend} onClick={onSend}>
              Pošalji preporuku
            </GameButton>
          ) : <p className="ui-muted">Samo vlasnik konfederacije šalje preporuke.</p>}
      </footer>
    </section>
  );
}

export default ConfederationBudgetMemberPanel;
