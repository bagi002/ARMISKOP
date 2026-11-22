import { formatEur } from '../../../utils/cityEconomyUi';

// Detalj u modalu: akcije pa grupe rashoda (REQ-SW-663).
function StateLastTurnSpendDetail({ spend }) {
  if (!spend) return <p className="ui-muted">Nema podataka za zatvoreni potez.</p>;
  return (
    <div className="se-last-turn-detail">
      <div className="state-loan-tiles">
        <div className="state-loan-tile is-debt">
          <span>Ukupno potroseno</span>
          <strong>{spend.totalLabel}</strong>
        </div>
        {spend.income != null ? (
          <div className="state-loan-tile is-credit">
            <span>Prihod</span>
            <strong>{formatEur(spend.income)}</strong>
          </div>
        ) : null}
        {spend.balance != null ? (
          <div className={`state-loan-tile${spend.balance < 0 ? ' is-debt' : ' is-credit'}`}>
            <span>Saldo</span>
            <strong>{formatEur(spend.balance)}</strong>
          </div>
        ) : null}
      </div>
      {spend.actions.length ? (
        <section>
          <h3 className="se-last-turn-actions-title">Akcije</h3>
          <ul className="se-last-turn-groups">
            {spend.actions.map((action) => (
              <li key={action.key}>
                <div className="se-last-turn-group-head">
                  <strong>{action.label}</strong>
                  <span>{formatEur(action.amount)}</span>
                </div>
                {(action.cityName || action.armyName) ? (
                  <ul>
                    {action.cityName ? <li><span>Grad</span><span>{action.cityName}</span></li> : null}
                    {action.armyName ? <li><span>Vojska</span><span>{action.armyName}</span></li> : null}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="ui-muted">Nema pojedinacnih akcija; vidi grupe rashoda ispod.</p>
      )}
      {spend.groups.length ? (
        <section>
          <h3 className="se-last-turn-actions-title">Grupe rashoda</h3>
          <ul className="se-last-turn-groups">
            {spend.groups.map((group) => (
              <li key={group.key}>
                <div className="se-last-turn-group-head">
                  <strong>{group.label}</strong>
                  <span>{formatEur(group.total)}</span>
                </div>
                {group.items.length ? (
                  <ul>
                    {group.items.map((item) => (
                      <li key={item.key}>
                        <span>{item.label}</span>
                        <span>{formatEur(item.amount)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default StateLastTurnSpendDetail;
