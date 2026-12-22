import MandateParamsEditor from '../../government/mandate/MandateParamsEditor';
import MandatePlanList from '../../government/mandate/MandatePlanList';

// Izabrana opcija generala: šta radi, šta bi uradila sljedećeg poteza, prošli potez i parametri (REQ-SW-401, REQ-SW-1373).
function GeneralOptionDetail({ option, busy, onSaveParams }) {
  const [lastReport] = option.reports ?? [];
  return (
    <section className="ks-panel ks-general-detail" aria-labelledby="general-opcija">
      <header>
        <h2 id="general-opcija">{option.label}</h2>
        <span className={option.enabled ? 'ks-tone-good' : 'ks-tone-quiet'}>{option.enabled ? 'Uključeno' : 'Isključeno'}</span>
      </header>
      <p>{option.summary}</p>
      <div className="ks-general-scroll">
        <div className="ks-general-plans">
          <section>
            <h3>{option.enabled ? 'Sljedeći potez' : 'Sljedeći potez, kada bi bila uključena'}</h3>
            <MandatePlanList {...option.preview} emptyText="Ništa, stanje odgovara ciljevima i parametrima." />
          </section>
          <section>
            <h3>{lastReport ? `Prošli potez (${lastReport.turnNumber})` : 'Prošli potez'}</h3>
            <MandatePlanList actions={lastReport?.actions} skipped={lastReport?.skipped} emptyText={lastReport ? 'Nije bilo radnji.' : 'Još nije radila nijednog poteza.'} />
          </section>
        </div>
        {option.paramSpecs.length ? (
          <section className="ks-general-params">
            <h3>Parametri</h3>
            <MandateParamsEditor key={option.key} specs={option.paramSpecs} params={option.params} busy={busy} onSave={onSaveParams} />
          </section>
        ) : null}
      </div>
    </section>
  );
}

export default GeneralOptionDetail;
