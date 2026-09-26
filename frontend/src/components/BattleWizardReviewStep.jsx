import { formatPoints } from '../utils/simulationWarsUi';

function SelectionSummary({ title, participant, territorialName, summary, tone }) {
  return (
    <section className={`battle-review-side ${tone}`}>
      <header>
        <h4>{title}</h4>
        <strong>{participant?.stateName ?? 'Nije izabrano'}</strong>
        {territorialName && territorialName !== participant?.stateName ? (
          <span className="battle-review-territorial">teritorija: {territorialName}</span>
        ) : null}
      </header>
      <dl>
        <div>
          <dt>Jedinica</dt>
          <dd>{summary.unitCount}</dd>
        </div>
        <div>
          <dt>Naoruzanja</dt>
          <dd>{summary.quantity} kom.</dd>
        </div>
        <div>
          <dt>Poena</dt>
          <dd>{formatPoints(summary.points)}</dd>
        </div>
        <div>
          <dt>Kopnena sredstva</dt>
          <dd className={summary.groundOccupationQuantity > 0 ? 'positive' : 'negative'}>
            {summary.groundOccupationQuantity} kom.
          </dd>
        </div>
      </dl>
      <ul className="battle-review-units">
        {summary.groups.map((group) => (
          <li key={group.id}>
            <span>
              {group.stateName} / {group.armyName} / <strong>{group.name}</strong>
            </span>
            <span>{group.totalQuantity} kom.</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function BattleWizardReviewStep({
  draft,
  war,
  attacker,
  defender,
  attackerTerritorialName,
  defenderTerritorialName,
  attackerSummary,
  defenderSummary
}) {
  const targetTerritory = Number(draft.targetTerritory) || 0;

  return (
    <div className="battle-wizard-panel battle-review">
      <section className="battle-review-summary">
        <h4>{draft.name || 'Bez naziva'}</h4>
        <ul>
          <li>
            Rat: <strong>{war.name}</strong>
          </li>
          <li>
            Napad: <strong>{attacker?.stateName ?? '-'}</strong> na <strong>{defender?.stateName ?? '-'}</strong>
          </li>
          <li>
            Teritorija se rezervise na: <strong>{attackerTerritorialName ?? '-'}</strong> (zaledje) i{' '}
            <strong>{defenderTerritorialName ?? '-'}</strong> (cilj)
          </li>
          <li>
            Ciljana teritorija: <strong>{targetTerritory} km2</strong>, zaledje:{' '}
            <strong>{Number(draft.backlineTerritory) || 0} km2</strong>
          </li>
          <li>
            Prag za zavrsetak od strane napadaca: <strong>{Math.ceil(targetTerritory * 0.5)} km2</strong>
          </li>
          <li className="battle-review-risk">
            Teritorijalni rizik: napadac moze izgubiti do <strong>{Number(draft.backlineTerritory) || 0} km2</strong>{' '}
            sopstvenog zaledja ako odbrana probije front.
          </li>
        </ul>
        <p className="muted-text">
          Prvi borbeni krug izvrsava se pri sledecoj tromesecnoj obradi simulacije. Angazovane jedinice ostaju
          rezervisane za ovu bitku, dok se njihovo naoruzanje i struktura mogu aktivno menjati tokom borbe.
        </p>
      </section>

      <div className="battle-review-sides">
        <SelectionSummary
          title="Napad"
          participant={attacker}
          territorialName={attackerTerritorialName}
          summary={attackerSummary}
          tone="attacker"
        />
        <SelectionSummary
          title="Odbrana"
          participant={defender}
          territorialName={defenderTerritorialName}
          summary={defenderSummary}
          tone="defender"
        />
      </div>
    </div>
  );
}

export default BattleWizardReviewStep;
