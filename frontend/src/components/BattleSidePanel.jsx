import { formatPoints } from '../utils/simulationWarsUi';

const releaseLabels = {
  voluntary_withdrawal: 'Povucena iz borbe',
  peace_agreement: 'Oslobodjena mirovnim sporazumom',
  converted_to_holding: 'Pretvorena u holding: borbu nastavljaju njene jedinice'
};

function EngagementBlock({ engagement }) {
  const releaseLabel = releaseLabels[engagement.releaseReason] ?? 'Oslobodjena po zavrsetku bitke';

  return (
    <li className={`battle-engagement ${engagement.status === 'released' ? 'released' : ''}`}>
      <strong>{engagement.groupName}</strong>
      {engagement.isUnContingent ? <span className="battle-engagement-un-badge">UN kontingent</span> : null}
      <span className="battle-engagement-origin">
        {engagement.stateName} / {engagement.armyName}
      </span>
      {engagement.status === 'released' ? <span className="battle-engagement-release-reason">{releaseLabel}</span> : null}
    </li>
  );
}

function BattleSidePanel({ title, tone, side, stateName, participants, battleStatus, onReinforce, onWithdraw, isBusy }) {
  const activeEngagements = side.engagements.filter((engagement) => engagement.status === 'active');
  const releasedEngagements = side.engagements.filter((engagement) => engagement.status !== 'active');

  return (
    <section className={`battle-side-panel ${tone}`}>
      <header className="battle-side-header">
        <div>
          <span className="war-side-tag">{title}</span>
          <h3>{stateName}</h3>
          <p className="battle-side-participants">{participants.map((entry) => entry.stateName).join(', ')}</p>
        </div>
        {battleStatus === 'active' ? (
          <div className="battle-side-actions">
            {onReinforce ? (
              <button type="button" className="button secondary small" onClick={onReinforce} disabled={isBusy}>
                Posalji pojacanje
              </button>
            ) : null}
            {onWithdraw && activeEngagements.length > 0 ? (
              <button type="button" className="button danger small" onClick={onWithdraw} disabled={isBusy}>
                Povuci jedinice
              </button>
            ) : null}
          </div>
        ) : null}
      </header>

      <dl className="battle-side-points">
        <div>
          <dt>Vazdusni fond</dt>
          <dd>{formatPoints(side.airPoints)}</dd>
        </div>
        <div>
          <dt>Kopneni fond</dt>
          <dd>{formatPoints(side.groundPoints)}</dd>
        </div>
        <div>
          <dt>Preostalo</dt>
          <dd>{side.remainingQuantity} kom.</dd>
        </div>
      </dl>

      <p className="battle-side-pvo-note">
        {side.pvoAttackCounted
          ? 'ATK PVO ulazi u vazdusni fond jer protivnik ima avione ili helikoptere.'
          : 'ATK PVO je iskljucen iz vazdusnog fonda jer protivnik nema avione ni helikoptere.'}
      </p>

      <div className="battle-table-scroll" role="region" aria-label={`Naoružanje: ${stateName}`} tabIndex={0}>
      <table className="battle-category-table">
        <thead>
          <tr>
            <th scope="col">Kategorija</th>
            <th scope="col">Kom.</th>
            <th scope="col">ATK</th>
            <th scope="col">DEF</th>
            <th scope="col">HELTH</th>
          </tr>
        </thead>
        <tbody>
          {side.categoryTotals.map((entry) => (
            <tr key={entry.category} className={entry.quantity === 0 ? 'empty' : ''}>
              <th scope="row">{entry.label}</th>
              <td>{entry.quantity}</td>
              <td>{formatPoints(entry.attack)}</td>
              <td>{formatPoints(entry.defense)}</td>
              <td>{formatPoints(entry.health)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <h4 className="battle-engagements-title">Angazovane jedinice ({activeEngagements.length})</h4>
      <ul className="battle-engagement-list">
        {activeEngagements.map((engagement) => (
          <EngagementBlock key={engagement.id} engagement={engagement} />
        ))}
        {activeEngagements.length === 0 ? <li className="muted-text">Nema aktivnih angazovanja.</li> : null}
      </ul>

      {releasedEngagements.length > 0 ? (
        <details className="battle-released-engagements">
          <summary>Oslobodjene jedinice ({releasedEngagements.length})</summary>
          <ul className="battle-engagement-list">
            {releasedEngagements.map((engagement) => (
              <EngagementBlock key={engagement.id} engagement={engagement} />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

export default BattleSidePanel;
