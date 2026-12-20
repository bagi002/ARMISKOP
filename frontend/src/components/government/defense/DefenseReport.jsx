import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { GameButton } from '../../ui';
import MandatePlanList from '../mandate/MandatePlanList';

function MandateReportPair({ option }) {
  const { lastReport, preview } = option;
  return (
    <div className="ks-defense-report-pair">
      <section>
        <h5>Izvršeno</h5>
        {lastReport ? (
          <>
            <p>Potez {lastReport.turnNumber}{lastReport.acting ? ' · izvještaj v.d.' : ''}</p>
            <p className="ks-tone-quiet">Potrošeno {formatSettlementAmount(lastReport.spent)} · Raspoloživo {formatSettlementAmount(lastReport.available)}</p>
            <MandatePlanList {...lastReport} emptyText="Nema izvršenih radnji za ovaj potez." />
          </>
        ) : <p>Nema izvještaja zatvorenog poteza.</p>}
      </section>
      <section>
        <h5>Planirano</h5>
        {preview ? (
          <>
            <p>Procjena za sljedeći potez</p>
            <MandatePlanList {...preview} emptyText="Nema predloženih radnji." />
          </>
        ) : <p>Procjena nije dostupna za ovu smjernicu.</p>}
      </section>
    </div>
  );
}

function DefenseReport({ options, selected, onSelect }) {
  if (!selected) return <div className="ks-plate ks-scroll"><p>Izvještaji i planovi smjernica nisu dostupni.</p></div>;
  return (
    <div className="ks-defense-report">
      <section className="ks-plate ks-scroll ks-defense-report-list" aria-label="Smjernice s izvještajima">
        <h4>Izaberi smjernicu</h4>
        <ul>
          {options.map((option) => (
            <li key={option.key}>
              <GameButton aria-pressed={option.key === selected.key} onClick={() => onSelect(option.key)}>
                <strong>{option.label}</strong>
                <small>{option.lastReport ? `Izvještaj · potez ${option.lastReport.turnNumber}` : 'Nema izvještaja'}</small>
              </GameButton>
            </li>
          ))}
        </ul>
      </section>
      <div className="ks-plate ks-scroll ks-defense-report-main">
        <h4>{selected.label}</h4>
        <MandateReportPair option={selected} />
      </div>
    </div>
  );
}

export { MandateReportPair };
export default DefenseReport;
