import { useState } from 'react';
import useKinActions from '../../hooks/useKinActions';
import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { buildKinTasks, kinForState } from '../../utils/kinDossierUi';
import { sumKinAbroad } from '../../utils/kinSupportUi';
import { ErrorState, GameButton, LoadingState } from '../ui';
import KinStateBirth from './KinStateBirth';
import KinStateGovernment from './KinStateGovernment';
import KinStateRequests from './KinStateRequests';
import KinStateUprising from './KinStateUprising';

// Odjeljak Sunarodnici u dosijeu države (REQ-SW-1364): položaj naše nacije u toj državi i svi poslovi iz REQ-SW-649,
// REQ-SW-650 i REQ-SW-912 za nju. Zapis je zajednički za registar i dosije, pa ga prelazak na drugu državu ne učitava ponovo.
function KinStateSection({ simulationId, row, kin, onChanged }) {
  const { record, error, busy, reload } = kin;
  const actions = useKinActions(simulationId, kin, onChanged);
  const [picked, setPicked] = useState(null);
  if (!record) return error ? <ErrorState message={error} onRetry={reload} /> : <LoadingState message="Učitavanje sunarodnika…" />;

  const here = kinForState(record, row.stateId);
  const { tasks, first } = buildKinTasks(here);
  const task = tasks.find((entry) => entry.key === picked)?.key ?? first;
  const facts = [
    ['Nacija', record.nationality?.name ?? '—'],
    ['U ovoj državi', formatPopulation(here.population)],
    ['Sunarodnici u inostranstvu', formatPopulation(sumKinAbroad(record.hosts))],
    ['Vlade u egzilu', record.movements.filter((entry) => entry.isExile).length],
    ['Spoljne obaveze', formatEur(record.budgets.foreign)],
    ['Infrastruktura', formatEur(record.budgets.infrastructure)]
  ];
  const shared = { simulationId, stateName: row.name, kin: here, record, form: actions.form, busy };
  return (
    <div className="ks-section-stack">
      <dl className="ks-kin-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="ks-mode" role="group" aria-label="Posao sa sunarodnicima">
        {tasks.map((entry) => <GameButton key={entry.key} size="small" aria-pressed={entry.key === task} onClick={() => setPicked(entry.key)}>{entry.label}</GameButton>)}
      </div>
      {task === 'requests' ? <KinStateRequests {...shared} onRequest={actions.request} /> : null}
      {task === 'movement' ? <KinStateGovernment {...shared} onFound={actions.found} onFund={actions.fund} /> : null}
      {task === 'uprising' ? <KinStateUprising {...shared} onLaunch={actions.launch} /> : null}
      {task === 'birth' ? <KinStateBirth {...shared} onInvest={actions.invest} /> : null}
    </div>
  );
}

export default KinStateSection;
