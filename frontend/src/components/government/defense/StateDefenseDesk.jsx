import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useActionToasts from '../../../hooks/useActionToasts';
import useMandate from '../../../hooks/useMandate';
import useStateGovernment from '../../../hooks/useStateGovernment';
import { DEFENSE_POST, DEFENSE_TABS, buildDefenseOverview, resolveDefenseReturn, resolveLatestDefenseReport } from '../../../utils/defenseDeskUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { DeskContext } from '../../../context/DeskContextSlot';
import { ModuleBar } from '../../komanda';
import { ErrorState, GameButton, GameTabPanels, GameTabs, LoadingState } from '../../ui';
import DefenseMandate from './DefenseMandate';
import MinistryTimeline from '../mandate/MinistryTimeline';
import { DefenseOverview, DefenseSpending } from './DefenseOverview';
import DefenseReport from './DefenseReport';
import DefenseArmyBudgets from './DefenseArmyBudgets';

// Nosilac, mandat i kasa Vojska stoje u istom redu sa karticama (REQ-SW-1348).
function DefenseHeadline({ overview, mandate, finances, back, tabs }) {
  const pot = finances.record?.budgets?.categories?.find(({ key }) => key === 'military');
  const holder = overview.holder?.fullName ?? (overview.acting ? 'Vršilac dužnosti (v.d.)' : overview.post || mandate.record ? 'Upražnjeno' : 'Podatak nije dostupan');
  const status = overview.active === undefined ? (mandate.error ? 'Podatak nije dostupan' : 'Učitavanje…')
    : overview.active === 0 ? 'Nema uključenih smjernica' : `${overview.active} od ${mandate.record.options.length} smjernica uključeno`;
  return (
    <>
      {back ? <DeskContext><GameButton size="small" to={back.to}>{back.label}</GameButton></DeskContext> : null}
      <ModuleBar title="Ministarstvo odbrane" heading="h3" tabs={tabs} facts={[
        { label: 'Nosilac', value: holder },
        { label: 'Mandat', value: status },
        { label: 'Kasa Vojska', value: pot ? formatSettlementAmount(pot.balance) : finances.isLoading ? 'Učitavanje…' : 'Podatak nije dostupan' }
      ]} />
    </>
  );
}

// abroad: mirovne snage i slanje jedinica savezniku sa stare kartice Vojska (REQ-SW-1320, REQ-SW-1325).
function StateDefenseDesk({ simulationId, stateId, finances, abroad = null }) {
  const [params, setParams] = useSearchParams();
  const groupId = useId();
  const [drafts, setDrafts] = useState({});
  const reportRef = useRef(null);
  const focusReport = useRef(false);
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(Number(stateId));
  const government = useStateGovernment(simulationId, stateId);
  const defenseHolder = government.record?.posts?.find(({ post }) => post === DEFENSE_POST)?.holder?.id;
  const mandate = useMandate(simulationId, stateId, DEFENSE_POST, defenseHolder);
  const overview = buildDefenseOverview(government.record, mandate.record);
  const options = mandate.record?.options ?? [];
  const tabs = abroad ? DEFENSE_TABS : DEFENSE_TABS.filter(({ key }) => key !== 'abroad');
  const tab = tabs.find(({ key }) => key === params.get('defenseView'))?.key ?? 'overview';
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
  const changeDraft = (key, draft) => setDrafts((current) => {
    const next = { ...current };
    if (draft) next[key] = draft;
    else delete next[key];
    return next;
  });
  const openReport = (key) => {
    focusReport.current = true;
    update({ defenseView: 'report', directive: key ?? option?.key, candidate: null });
  };
  let panel;
  switch (tab) {
    case 'mandate':
      panel = <DefenseMandate government={government} mandate={mandate} context={context} picking={params.get('candidate') === '1'}
        onPick={(picking) => update({ candidate: picking ? '1' : null })} onReport={openReport}
        selected={option} drafts={drafts} onSelect={(key) => update({ directive: key })} onDraft={changeDraft} finance={finances.record} />;
      break;
    case 'spending':
      panel = <DefenseSpending finances={finances} simulationId={simulationId} stateId={stateId} onReport={openReport} onBudgets={() => openTab('budgets')} />;
      break;
    case 'budgets':
      panel = <DefenseArmyBudgets simulationId={simulationId} stateId={stateId} />;
      break;
    case 'abroad':
      panel = <section className="ks-plate ks-scroll ks-defense-work ks-defense-abroad" aria-label="Jedinice izvan države">{abroad}</section>;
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
      <DefenseHeadline overview={overview} mandate={mandate} finances={finances} back={back}
        tabs={<GameTabs groupId={groupId} tabs={tabs} activeKey={tab} onChange={openTab} label="Ministarstvo odbrane" />} />
      {mandate.error && (tab !== 'mandate' || !mandate.record) ? <ErrorState compact title="Smjernice nisu dostupne" message={mandate.error} onRetry={mandate.reload} /> : null}
      <GameTabPanels groupId={groupId} tabs={tabs} activeKey={tab} className="ks-defense-content">
        {tab === 'report' && !mandate.record && !mandate.error ? <LoadingState message="Učitavanje izvještaja…" /> : panel}
      </GameTabPanels>
    </div>
  );
}

export default StateDefenseDesk;
