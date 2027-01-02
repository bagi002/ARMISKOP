import { useEffect, useState } from 'react';
import { fetchAnnualReport } from '../../api/simulationGovernmentApi';
import { GameButton, GameModal } from '../ui';

const decimals = (value) => value.toFixed(2).replace('.', ',');
const SOLVE_LABELS = { schooling: 'Otvori školovanje', science: 'Otvori Nauku', industry: 'Otvori industriju' };

// Godišnji izvještaj vlade o ulaganjima (REQ-SW-1668): sadašnja vrijednost, kretanje po godinama i upozorenje premijera,
// iz kojeg se jednim klikom otvara mjesto na kojem se rješava.
function AnnualReport({ simulationId, stateId, onSolve }) {
  const [report, setReport] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current = true;
    setReport(null);
    // Bez izvještaja (npr. greška mreže) sto vlade ostaje upotrebljiv; dugme se tada ne nudi.
    fetchAnnualReport(simulationId, stateId).then((data) => { if (current) setReport(data); }, () => {});
    return () => { current = false; };
  }, [simulationId, stateId]);

  const latest = report?.latest;
  if (!latest) return null;
  const top = Math.max(...report.years.map(({ value }) => value), 1);
  const solve = (target) => {
    setOpen(false);
    onSolve(target);
  };
  const targets = [...new Set(latest.warning?.reasons.map((reason) => reason.target) ?? [])];

  return (
    <>
      <GameButton size="small" onClick={() => setOpen(true)}>{latest.warning ? 'Godišnji izvještaj · upozorenje' : 'Godišnji izvještaj'}</GameButton>
      <GameModal isOpen={open} title={`Godišnji izvještaj vlade · ${latest.year}`} onClose={() => setOpen(false)}>
        <div className="ks-annual">
          <p className="ks-annual-value">{latest.summary}</p>
          <p className="ks-tone-quiet">{latest.trend} Računa se kao da država cijeli godišnji prihod uloži u fabrike, razvojne kompanije, naučne centre i školovanje.</p>
          <ol aria-label="Vrijednost po godinama">
            {report.years.map(({ year, value }) => (
              <li key={year}><span>{year}</span><i style={{ width: `${(value / top) * 100}%` }} /><b>{decimals(value)} EUR</b></li>
            ))}
          </ol>
          {latest.warning ? (
            <section className="ks-plate" aria-label="Upozorenje premijera">
              <h4 className="ks-tone-warn">Premijer upozorava</h4>
              {latest.warning.messages.map((message) => <p key={message}>{message}</p>)}
              <ul>{latest.warning.reasons.map((reason) => <li key={reason.key}>{reason.text}</li>)}</ul>
              <div className="ks-annual-actions">
                {targets.map((target, index) => (
                  <GameButton key={target} variant={index ? 'secondary' : 'primary'} onClick={() => solve(target)}>{SOLVE_LABELS[target]}</GameButton>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </GameModal>
    </>
  );
}

export default AnnualReport;
