import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ErrorState, GameButton, LoadingState, SegmentFillBar } from '../../ui';

// Kasa Vojska (REQ-SW-1411): stanje, priliv i troškovi sljedećeg obračuna. Svaki trošak otvara detalj desno.
function DefenseTreasury({ treasury, finances, isDetailOpen, onSpending }) {
  return (
    <section className="ks-plate ks-defense-treasury" aria-label="Kasa Vojska">
      <h4>Kasa Vojska {treasury ? <strong className={treasury.balance < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(treasury.balance)}</strong> : null}</h4>
      {finances.error ? <ErrorState compact title="Finansije nisu osvježene" message={finances.error} onRetry={finances.reload} /> : null}
      {treasury ? (
        <>
          <dl className="ks-defense-flow">
            <div><dt>Stiže</dt><dd>{formatSettlementAmount(treasury.income)}</dd></div>
            <div><dt>Troši</dt><dd>{formatSettlementAmount(treasury.mandatory)}</dd></div>
            <div><dt>Poslije obračuna</dt><dd className={treasury.after < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(treasury.after)}</dd></div>
          </dl>
          {treasury.costs.length ? (
            <>
              <SegmentFillBar className="ks-defense-costs" label={`Troškovi vojske: ${treasury.costs.map((cost) => `${cost.label} ${Math.round(cost.share)}%`).join(', ')}`}
                segments={treasury.costs.map((cost) => ({ key: cost.key, className: `is-${cost.key}`, width: cost.share }))} />
              <ul className="ks-defense-legend">
                {treasury.costs.map((cost) => (
                  <li key={cost.key}>
                    <GameButton size="small" aria-expanded={isDetailOpen} onClick={onSpending}>
                      <i className={`is-${cost.key}`} aria-hidden="true" />{cost.label} <strong>{formatSettlementAmount(cost.amount)}</strong>
                    </GameButton>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>Vojska nema obaveza u sljedećem obračunu. <GameButton size="small" variant="ghost" aria-expanded={isDetailOpen} onClick={onSpending}>Potrošnja</GameButton></p>
          )}
        </>
      ) : finances.error ? null : finances.isLoading === false ? <p>Podaci o kasi nisu dostupni.</p> : <LoadingState message="Učitavanje kase…" />}
    </section>
  );
}

export default DefenseTreasury;
