import { useSearchParams } from 'react-router-dom';
import WarBattlesPanel from '../WarBattlesPanel';
import WarPeacePanel from '../WarPeacePanel';
import WarTimelinePanel from '../WarTimelinePanel';
import { GameTabs } from '../ui';

function WarReports({ detail, completedBattles, activeTab }) {
  const { simulation, war, peaceAgreements, timeline } = detail;
  const [params, setParams] = useSearchParams();
  const showAgreement = activeTab === 'peace' || params.has('agreement') || (war.status === 'completed' && peaceAgreements.length > 0);
  const fallback = activeTab === 'timeline' ? 'timeline' : showAgreement ? 'agreements' : 'battles';
  const tabs = [
    { key: 'battles', label: 'Završene bitke', badge: completedBattles.length },
    { key: 'agreements', label: 'Potpisani sporazumi', badge: peaceAgreements.length },
    { key: 'timeline', label: 'Hronologija', badge: timeline.length }
  ];
  const requested = params.get('report');
  const report = activeTab === 'reports' && tabs.some(({ key }) => key === requested) ? requested : fallback;
  const show = (key) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('tab', 'reports');
    next.set('report', key);
    return next;
  }, { replace: true });

  return (
    <div className="ks-war-reports">
      <GameTabs asFilter tabs={tabs} activeKey={report} onChange={show} label="Arhiva rata" />
      {report === 'battles' ? (
        <WarBattlesPanel battles={completedBattles} simulationId={simulation.id} warId={war.id}
          emptyTitle="Nema završenih bitaka" emptyHint="Izvještaj se pojavljuje kada se bitka završi." />
      ) : null}
      {report === 'agreements' ? <WarPeacePanel desk simulationId={simulation.id} peaceAgreements={peaceAgreements}
        secessionOutcome={war.independenceCrisis?.warOutcome} /> : null}
      {report === 'timeline' ? <WarTimelinePanel timeline={timeline} /> : null}
    </div>
  );
}

export default WarReports;
