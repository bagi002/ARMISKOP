import { useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useActionToasts from '../../../hooks/useActionToasts';
import useMandate from '../../../hooks/useMandate';
import useStateGovernment from '../../../hooks/useStateGovernment';
import { DEFENSE_POST, DEFENSE_TABS, buildDefenseOverview, resolveDefenseReturn, resolveDefenseView, resolveLatestDefenseReport } from '../../../utils/defenseDeskUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { DeskContext } from '../../../context/DeskContextSlot';
import { ModuleBar } from '../../komanda';
import { ErrorState, GameButton, GameTabPanels, GameTabs } from '../../ui';
import DefenseAppointDialog from './DefenseAppointDialog';
import DefenseArmyBudgets from './DefenseArmyBudgets';
import DefenseDetail from './DefenseDetail';
import DefenseMandate from './DefenseMandate';
import DefenseOverview from './DefenseOverview';

// Pregled ima svoje odjeljke za ministra, mandat i kasu; na ostalim karticama kratki podaci stoje u traci (REQ-SW-1348, REQ-SW-1411).
function DefenseHeadline({ overview, mandate, finances, back, tabs, showFacts }) {
  const pot = finances.record?.budgets?.categories?.find(({ key }) => key === 'military');
  const holder = overview.holder?.fullName ?? (overview.acting ? 'Vršilac dužnosti (v.d.)' : overview.post || mandate.record ? 'Upražnjeno' : 'Podatak nije dostupan');
  const status = overview.active === undefined ? (mandate.error ? 'Podatak nije dostupan' : 'Učitavanje…')
    : overview.active === 0 ? 'Nema uključenih smjernica' : `${overview.active} od ${mandate.record.options.length} smjernica uključeno`;
  return (
    <>
      {back ? <DeskContext><GameButton size="small" to={back.to}>{back.label}</GameButton></DeskContext> : null}
      <ModuleBar title="Ministarstvo odbrane" heading="h3" tabs={tabs} facts={showFacts ? [
        { label: 'Nosilac', value: holder },
        { label: 'Mandat', value: status },
        { label: 'Kasa Vojska', value: pot ? formatSettlementAmount(pot.balance) : finances.isLoading ? 'Učitavanje…' : 'Podatak nije dostupan' }
      ] : []} />
    </>
  );
}

// abroad: mirovne snage i slanje jedinica savezniku sa stare kartice Vojska (REQ-SW-1320, REQ-SW-1325).
function StateDefenseDesk({ simulationId, stateId, finances, abroad = null }) {
  const [params, setParams] = useSearchParams();
  const groupId = useId();
  const [drafts, setDrafts] = useState({});
  const deskRef = useRef(null);
  const focusDetail = useRef(false);
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(Number(stateId));
  const government = useStateGovernment(simulationId, stateId);
  const defenseHolder = government.record?.posts?.find(({ post }) => post === DEFENSE_POST)?.holder?.id;
  const mandate = useMandate(simulationId, stateId, DEFENSE_POST, defenseHolder);
  const overview = buildDefenseOverview(government.record, mandate.record);
  const options = mandate.record?.options ?? [];
  const tabs = abroad ? DEFENSE_TABS : DEFENSE_TABS.filter(({ key }) => key !== 'abroad');
  const { tab, detail } = resolveDefenseView(params, { hasAbroad: Boolean(abroad) });
  const option = options.find(({ key }) => key === params.get('directive')) ?? resolveLatestDefenseReport(options) ?? options[0];
  const back = resolveDefenseReturn(params, simulationId, stateId);
  const context = { overview, simulationId, stateId, canEdit };
  useActionToasts({ notice: government.notice });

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
  const openDetail = (key, directive) => {
    focusDetail.current = true;
    update({ defenseView: key, candidate: null, ...(directive ? { directive } : {}) });
  };
  const openReport = (key) => openDetail('report', options.some((entry) => entry.key === key) ? key : option?.key);
  const closeDetail = () => {
    update({ defenseView: null });
    deskRef.current?.focus();
  };
  const setPicking = (picking) => update({ candidate: picking ? '1' : null });
  let panel;
  switch (tab) {
    case 'mandate':
      panel = <DefenseMandate government={government} mandate={mandate} context={context} onAppoint={() => setPicking(true)} onReport={openReport}
        selected={option} drafts={drafts} onSelect={(key) => update({ directive: key })} onDraft={changeDraft} finance={finances.record} />;
      break;
    case 'budgets':
      panel = <DefenseArmyBudgets simulationId={simulationId} stateId={stateId} />;
      break;
    case 'abroad':
      panel = <section className="ks-plate ks-scroll ks-defense-work ks-defense-abroad" aria-label="Jedinice izvan države">{abroad}</section>;
      break;
    default:
      panel = <DefenseOverview government={government} mandate={mandate} finances={finances} context={context} drafts={drafts}
        detailKey={detail} onDetail={openDetail} onReport={openReport} onMandate={() => openTab('mandate')} onAppoint={() => setPicking(true)}
        detail={detail ? (
          <DefenseDetail kind={detail} shouldFocus={focusDetail} government={government} mandate={mandate} finances={finances}
            simulationId={simulationId} stateId={stateId} selected={option} onSelect={(key) => update({ directive: key })}
            onReport={openReport} onBudgets={() => openTab('budgets')} onClose={closeDetail} />
        ) : null} />;
  }

  return (
    <div className="ks-defense" ref={deskRef} tabIndex={-1}>
      <DefenseHeadline overview={overview} mandate={mandate} finances={finances} back={back} showFacts={tab !== 'overview'}
        tabs={<GameTabs groupId={groupId} tabs={tabs} activeKey={tab} onChange={openTab} label="Ministarstvo odbrane" />} />
      {mandate.error && (tab !== 'mandate' || !mandate.record) ? <ErrorState compact title="Smjernice nisu dostupne" message={mandate.error} onRetry={mandate.reload} /> : null}
      <GameTabPanels groupId={groupId} tabs={tabs} activeKey={tab} className="ks-defense-content">
        {panel}
      </GameTabPanels>
      <DefenseAppointDialog government={government} post={overview.post} isOpen={canEdit && params.get('candidate') === '1'} onClose={() => setPicking(false)} />
    </div>
  );
}

export default StateDefenseDesk;
