import { useEffect, useId, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useActionToasts from '../../../hooks/useActionToasts';
import useMandate from '../../../hooks/useMandate';
import useStateGovernment from '../../../hooks/useStateGovernment';
import { DEFENSE_POST, DEFENSE_TABS, buildDefenseOverview, resolveDefenseReturn, resolveLatestDefenseReport } from '../../../utils/defenseDeskUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ErrorState, GameButton, GameTabPanels, GameTabs, LoadingState } from '../../ui';
import CandidatePicker from '../CandidatePicker';
import { MandateOptions } from '../mandate/MandateSection';
import MinistryTimeline from '../mandate/MinistryTimeline';
import MinisterSection from '../MinisterSection';
import { DefenseOverview, DefenseSpending } from './DefenseOverview';
import DefenseReport from './DefenseReport';

function DefenseHeadline({ overview, mandate, finances, back }) {
  const pot = finances.record?.budgets?.categories?.find(({ key }) => key === 'military');
  const holder = overview.holder?.fullName ?? (overview.acting ? 'Vršilac dužnosti (v.d.)' : overview.post || mandate.record ? 'Upražnjeno' : 'Podatak nije dostupan');
  const status = overview.active === undefined ? (mandate.error ? 'Podatak nije dostupan' : 'Učitavanje…')
    : overview.active === 0 ? 'Nema uključenih smjernica' : `${overview.active} od ${mandate.record.options.length} smjernica uključeno`;
  return (
    <header className="ks-plate ks-defense-head">
      <div className="ks-defense-heading">
        <h3>Ministarstvo odbrane</h3>
        {back ? <GameButton size="small" to={back.to}>{back.label}</GameButton> : null}
      </div>
      <dl>
        <div><dt>Nosilac</dt><dd>{holder}</dd></div>
        <div><dt>Mandat</dt><dd>{status}</dd></div>
        <div><dt>Kasa Vojska</dt><dd>{pot ? formatSettlementAmount(pot.balance) : finances.isLoading ? 'Učitavanje…' : 'Podatak nije dostupan'}</dd></div>
      </dl>
    </header>
  );
}

function DefenseMandate({ government, mandate, context, picking, onPick, onReport }) {
  const { overview, simulationId, stateId, canEdit } = context;
  const post = overview.post;
  const reloadGovernment = () => government.reload();
  const appoint = async (engineer) => {
    if (await government.appoint(DEFENSE_POST, engineer, post.label)) onPick(false);
  };
  const refreshKey = post?.holder?.id ?? 'none';
  return (
    <div className="ks-defense-overview">
      <div className="ks-plate ks-scroll ks-defense-work">
        <MandateOptions mandate={mandate} simulationId={simulationId} stateId={stateId} canEdit={canEdit}
          refreshKey={refreshKey} onChanged={reloadGovernment} />
        <GameButton size="small" onClick={() => onReport()}>Otvori izvještaj</GameButton>
      </div>
      <aside className="ks-plate ks-scroll ks-defense-work">
        {government.error ? <ErrorState compact message={government.error} onRetry={government.reload} /> : null}
        {canEdit ? null : <p className="ks-tone-quiet">Samo pregled. Smjernice mijenja ovlašćeni igrač.</p>}
        {post && canEdit && picking ? (
          <CandidatePicker record={government.record} post={post} busy={government.busy} onPick={appoint} onBack={() => onPick(false)} />
        ) : post ? (
          <MinisterSection simulationId={simulationId} post={post} busy={government.busy} canEdit={canEdit}
            onAppoint={() => onPick(true)} onDismiss={() => government.dismiss(post.post, post.label)} />
        ) : <p>Podatak o nosiocu nije dostupan.</p>}
      </aside>
    </div>
  );
}

function StateDefenseDesk({ simulationId, stateId, finances }) {
  const [params, setParams] = useSearchParams();
  const groupId = useId();
  const reportRef = useRef(null);
  const focusReport = useRef(false);
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(Number(stateId));
  const government = useStateGovernment(simulationId, stateId);
  const defenseHolder = government.record?.posts?.find(({ post }) => post === DEFENSE_POST)?.holder?.id;
  const mandate = useMandate(simulationId, stateId, DEFENSE_POST, defenseHolder);
  const overview = buildDefenseOverview(government.record, mandate.record);
  const options = mandate.record?.options ?? [];
  const tab = DEFENSE_TABS.find(({ key }) => key === params.get('defenseView'))?.key ?? 'overview';
  const option = options.find(({ key }) => key === params.get('directive')) ?? resolveLatestDefenseReport(options) ?? options[0];
  const back = resolveDefenseReturn(params, simulationId, stateId);
  const context = { overview, simulationId, stateId, canEdit };
  useActionToasts({ notice: government.notice });

  useEffect(() => {
    if (tab === 'report' && focusReport.current) {
      reportRef.current?.focus();
      focusReport.current = false;
    }
  }, [tab]);

  const update = (values) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return next;
  }, { replace: true });
  const openTab = (key) => update({ defenseView: key === 'overview' ? null : key, candidate: null });
  const openReport = (key) => {
    focusReport.current = true;
    update({ defenseView: 'report', directive: key ?? option?.key, candidate: null });
  };
  let panel;
  switch (tab) {
    case 'mandate':
      panel = <DefenseMandate government={government} mandate={mandate} context={context} picking={params.get('candidate') === '1'}
        onPick={(picking) => update({ candidate: picking ? '1' : null })} onReport={openReport} />;
      break;
    case 'spending':
      panel = <DefenseSpending finances={finances} simulationId={simulationId} stateId={stateId} onReport={openReport} />;
      break;
    case 'report':
      panel = (
        <section ref={reportRef} tabIndex={-1} aria-label="Izvještaj Ministarstva odbrane" className="ks-defense-report-focus">
          <DefenseReport options={options} selected={option} onSelect={(key) => update({ directive: key })} />
        </section>
      );
      break;
    case 'history':
      panel = <section className="ks-plate ks-scroll ks-defense-work"><h4>Istorija resora</h4>
        {mandate.record || government.record ? (
          <MinistryTimeline changes={mandate.record?.changes} decisions={government.record?.recentDecisions} post={DEFENSE_POST} />
        ) : <p>Istorija još nije dostupna.</p>}
      </section>;
      break;
    default:
      panel = <DefenseOverview government={government} mandate={mandate} {...context}
        onReport={openReport} onMandate={() => openTab('mandate')} />;
  }

  return (
    <div className="ks-defense">
      <DefenseHeadline overview={overview} mandate={mandate} finances={finances} back={back} />
      <div className="ks-defense-nav"><GameTabs groupId={groupId} tabs={DEFENSE_TABS} activeKey={tab} onChange={openTab} label="Ministarstvo odbrane" /></div>
      {mandate.error ? <ErrorState compact title="Smjernice nisu dostupne" message={mandate.error} onRetry={mandate.reload} /> : null}
      <GameTabPanels groupId={groupId} tabs={DEFENSE_TABS} activeKey={tab} className="ks-defense-content">
        {tab === 'report' && !mandate.record && !mandate.error ? <LoadingState message="Učitavanje izvještaja…" /> : panel}
      </GameTabPanels>
    </div>
  );
}

export default StateDefenseDesk;
