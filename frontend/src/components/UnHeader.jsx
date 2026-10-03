import UnMetricsBar from './UnMetricsBar';

// Zaglavlje UN stranice: naziv, kratak opis i metrike organizacije (REQ-SW-208).
function UnHeader({ simulationName, metrics }) {
  return (
    <header className="panel-card un-header">
      <div className="un-header-copy">
        <span className="un-header-emblem" aria-hidden="true">UN</span>
        <div>
          <span className="un-eyebrow">Ujedinjene nacije · {simulationName}</span>
          <h1>Medjunarodna organizacija</h1>
          <p>Skupstina clanica, rezolucije i njihovo sprovodjenje, i trezor iz kog se finansiraju krediti i UN vojske.</p>
        </div>
      </div>
      <UnMetricsBar metrics={metrics} />
    </header>
  );
}

export default UnHeader;
