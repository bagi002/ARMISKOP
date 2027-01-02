import { useEffect, useState } from 'react';
import { fetchStateScience } from '../../../api/simulationScienceApi';
import { summarizeScienceBranches } from '../../../utils/scienceBriefUi';
import { GameButton } from '../../ui';

// Nauka u prozoru premijera i ministra prosvjete (REQ-SW-1750): ko bira granu, gdje su centri i upozorenja.
function ScienceBrief({ simulationId, stateId, onOpen }) {
  const [science, setScience] = useState(null);

  useEffect(() => {
    let current = true;
    // Bez podataka o nauci prozor ostaje upotrebljiv, samo bez ovog dijela.
    fetchStateScience(simulationId, stateId).then((data) => { if (current) setScience(data); }, () => {});
    return () => { current = false; };
  }, [simulationId, stateId]);

  if (!science?.centers.length) return null;
  const { chooser, rows } = summarizeScienceBranches(science);
  return (
    <section className="ks-science-brief" aria-label="Naučne grane">
      <h4>Naučne grane</h4>
      <p className="ks-tone-quiet">{chooser}</p>
      <ul>
        {rows.map((row) => (
          <li key={row.key}>
            <p><strong>{row.label} nv. {row.level}</strong> <span>centara: {row.centers}</span></p>
            {row.warnings.map((warning) => <p key={warning} className="ks-tone-warn">{warning}</p>)}
          </li>
        ))}
      </ul>
      <GameButton size="small" onClick={onOpen}>Otvori Nauku</GameButton>
    </section>
  );
}

export default ScienceBrief;
