import { useId, useState } from 'react';
import useMandate from '../../../hooks/useMandate';
import { resolveLatestDefenseReport } from '../../../utils/defenseDeskUi';
import { describeCandidateShortage } from '../../../utils/candidateSupplyUi';
import { MINISTRY_VIEWS } from '../../../utils/governmentDeskUi';
import { ErrorState, GameButton, GameTabPanels, GameTabs, LoadingState } from '../../ui';
import { MandateReportPair } from '../defense/DefenseReport';
import { MandateOptions } from '../mandate/MandateSection';
import MinistryTimeline from '../mandate/MinistryTimeline';
import MinisterSection from '../MinisterSection';
import PendingDecisionsBar from '../PendingDecisionsBar';

function CabinetReports({ options }) {
  const [selected, setSelected] = useState(null);
  const option = options.find(({ key }) => key === selected) ?? resolveLatestDefenseReport(options) ?? options[0];
  if (!option) return <p>Nema dostupne smjernice za izvještaj.</p>;
  return (
    <>
      <label className="ks-cabinet-report-filter">Smjernica
        <select value={option.key} onChange={(event) => setSelected(event.target.value)}>
          {options.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <MandateReportPair option={option} />
    </>
  );
}

function CabinetMandatePanel({ section, post, record, government, simulationId, stateId, canEdit }) {
  const mandate = useMandate(simulationId, stateId, post.post, post.holder?.id);
  if (section === 'mandate') return <MandateOptions mandate={mandate} simulationId={simulationId} stateId={stateId}
    canEdit={canEdit} refreshKey={post.holder?.id} onChanged={government.reload} />;
  if (!mandate.record) return mandate.error ? <ErrorState message={mandate.error} onRetry={mandate.reload} />
    : <LoadingState message="Učitavanje resora…" />;
  if (section === 'report') return <CabinetReports options={mandate.record.options} />;
  return <MinistryTimeline changes={mandate.record.changes} decisions={record.recentDecisions} post={post.post} />;
}

function CabinetMinistryDetails({ post, row, section, onSection, onCandidate, onDefense, isDefensePage, government, simulationId, stateId, canEdit }) {
  const groupId = useId();
  const { record } = government;
  const active = isDefensePage ? 'office' : section;
  const office = active === 'office';
  const views = MINISTRY_VIEWS;
  const content = office ? (
    <>
      <MinisterSection simulationId={simulationId} post={post} canEdit={canEdit} busy={government.busy}
        shortage={describeCandidateShortage(record, post)} onAppoint={onCandidate} onDismiss={() => government.dismiss(post.post, post.label)} />
      {row.decisions.length ? (
        <PendingDecisionsBar simulationId={simulationId} stateId={stateId} record={{ ...record, pendingDecisions: row.decisions }}
          canEdit={canEdit} onAnswered={government.reload} />
      ) : <p className="ks-tone-quiet">Ovaj resor nema odluka na čekanju.</p>}
    </>
  ) : <CabinetMandatePanel section={section} post={post} record={record} government={government}
    simulationId={simulationId} stateId={stateId} canEdit={canEdit} />;
  return (
    <section className="ks-plate ks-cabinet-ministry" aria-label={post.label}>
      <header className="ks-cabinet-ministry-head">
        <h4>{post.label}</h4>
        {isDefensePage ? <div className="ks-finance-actions">
          <GameButton size="small" onClick={() => onDefense('overview')}>Otvori Odbranu</GameButton>
          <GameButton size="small" onClick={() => onDefense('mandate')}>Mandat Odbrane</GameButton>
          <GameButton size="small" onClick={() => onDefense('report')}>Izvještaj Odbrane</GameButton>
        </div> : null}
      </header>
      {isDefensePage ? <div className="ks-scroll ks-cabinet-ministry-scroll">{content}</div> : (
        <>
          <GameTabs tabs={views} activeKey={active} onChange={onSection} groupId={groupId} label="Prikazi resora" />
          <GameTabPanels tabs={views} activeKey={active} groupId={groupId} className="ks-scroll ks-cabinet-ministry-scroll">
            {content}
          </GameTabPanels>
        </>
      )}
    </section>
  );
}

export default CabinetMinistryDetails;
