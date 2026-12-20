import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStateEconomy } from '../api/simulationEconomyApi';
import useSimulationStateEconomy from '../hooks/useSimulationStateEconomy';
import useStateEditor from '../hooks/useStateEditor';
import useStateFinances from '../hooks/useStateFinances';
import useStateStatistics from '../hooks/useStateStatistics';
import useStateSectionKeys from '../hooks/useStateSectionKeys';
import useStateManageActions from '../hooks/useStateManageActions';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import useHeadquarters from '../hooks/useHeadquarters';
import useActionToasts from '../hooks/useActionToasts';
import { StyleScope } from '../components/komanda';
import StateEditorDialog from '../components/StateEditorDialog';
import ConvertToConfederationModal from '../components/confederation/ConvertToConfederationModal';
import StateCommandHeader from '../components/state/StateCommandHeader';
import StateDeskBar from '../components/state/StateDeskBar';
import StateSectionNav from '../components/state/StateSectionNav';
import StateSectionView from '../components/state/StateSectionView';
import DiplomaticStateView from '../components/state/DiplomaticStateView';
import { useMultiplayer } from '../context/MultiplayerContext';
import { ConfederationViewProvider } from '../context/ConfederationViewContext';
import { defenseDeskHref, legacyArmiesSearch } from '../utils/defenseDeskUi';
import { isForeignDiplomaticView } from '../utils/diplomaticStateUi';
import { resolveWorldDirectoryReturn } from '../utils/worldDirectoryUi';
import { RETURN_PARAM } from '../utils/cityReturnPath';
import { resolveMapReturnPath } from '../utils/mapReturnContext';
import { buildOwnedStateLinks } from '../utils/playerStateUi';
import { countOpenItems } from '../utils/stateCommandUi';
import { resolveStateColor } from '../utils/stateOverviewUi';
import { resolveSettlement } from '../utils/stateEconomyViewUi';
import { buildCommandTiles, findStateSeries, resolveMetricTrend } from '../utils/stateCommandHeaderUi';
import { LEGACY_SECTION_ALIASES, buildStateSections, findSection, groupStateSections, resolveActiveSection } from '../utils/stateSectionsUi';
import { resolveNavProfile } from '../utils/simulationNavigation';
import { STATE_DESK_TABS, stateDeskSwitchPath, TERRITORY_TABS } from '../utils/stateDeskUi';
import { ErrorState, GameButton, LoadingState } from '../components/ui';

const NO_SECTIONS = Object.freeze([]);

// "Moja država" (REQ-SW-621, REQ-SW-956): zaglavlje sa stalnim pokazateljima, vodoravna navigacija sekcija u grupama
// i sadržaj sekcije, bez druge bočne trake pored menija igre. GM vidi istu stranicu sa "Uredi" i svim sekcijama.
function SimulationStatePage() {
  const { simulationId, stateId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { record, loadError, actionError, notice, busyAction, runAction, reload, isLoading } = useSimulationStateEconomy(simulationId, stateId);
  const multiplayer = useMultiplayer();
  useActionToasts({ notice, error: actionError });
  const editor = useStateEditor(simulationId, stateId, () => runAction('edit', () => fetchSimulationStateEconomy(simulationId, stateId), 'Izmjene države su sačuvane.'));
  const [convertOpen, setConvertOpen] = useState(false);
  const isMine = multiplayer.usesSeats && Boolean(multiplayer.player) && multiplayer.ownsState(Number(stateId));
  const isMemberViewer = multiplayer.usesSeats && !isMine && Boolean(multiplayer.isMemberOfConfederation?.(Number(stateId)));
  const canConvert = Boolean(
    record?.state
    && !record.state.isConfederation
    && !record.state.isUnEntity
    && (multiplayer.canUseGmTools || isMine)
  );
  const finances = useStateFinances(simulationId, stateId, record?.state?.budget, record?.simulation?.turnNumber);
  const statistics = useStateStatistics(simulationId, record?.simulation?.turnNumber);
  const headquarters = useHeadquarters(simulationId, { withSummary: isMine });
  const manage = useStateManageActions({ simulationId, stateId, runAction, busyAction, editor, canEdit: Boolean(multiplayer.canUseGmTools) });

  const settlement = finances.record ? resolveSettlement(finances.record) : null;
  const sections = useMemo(() => (record ? buildStateSections({
    ...record,
    canUseGmTools: multiplayer.canUseGmTools,
    openCount: isMine ? countOpenItems(headquarters.summary) : 0,
    settlementAfter: settlement ? settlement.after : null,
    memberOfConfederation: isMemberViewer
  }) : NO_SECTIONS), [record, isMine, isMemberViewer, headquarters.summary, settlement?.after, multiplayer.canUseGmTools]); // eslint-disable-line react-hooks/exhaustive-deps
  const requestedTab = searchParams.get('tab');
  const requested = LEGACY_SECTION_ALIASES[requestedTab] ?? requestedTab;
  const activeKey = resolveActiveSection(requested === 'defense' ? 'armies' : requested, sections);
  const deskKey = record ? activeKey : requested ?? 'overview';
  const stateModule = useUiModule('state');
  const relationsModule = useUiModule('relations');
  const economyModule = useUiModule('economy');
  const defenseModule = useUiModule('defense');
  const governmentModule = useUiModule('government');
  const isPlay = resolveNavProfile(multiplayer.mode) === 'play';
  const ownPlayState = isMine && isPlay;
  const stateDesk = stateModule && ownPlayState && STATE_DESK_TABS.includes(deskKey);
  const economyDesk = economyModule && isPlay && (isMine || isMemberViewer) && deskKey === 'economy';
  const canOpenDefense = defenseModule && (isMine || multiplayer.canUseGmTools) && !record?.state?.isUnEntity;
  const defenseDesk = canOpenDefense && requested === 'defense';
  const governmentDesk = governmentModule && (isMine || multiplayer.canUseGmTools) && deskKey === 'government';
  // Stara kartica Vojska svoje države u SP/MP vodi na Odbranu → Budžeti vojski (REQ-SW-1320, Issue #787); GM je zadržava.
  const legacyArmies = Boolean(record) && canOpenDefense && ownPlayState && requestedTab === 'armies';
  useEffect(() => {
    if (legacyArmies) setSearchParams((current) => legacyArmiesSearch(current), { replace: true });
  }, [legacyArmies, setSearchParams]);
  const desk = stateDesk || economyDesk || defenseDesk || governmentDesk || (relationsModule && deskKey === 'relations');
  usePublishDeskShell(desk);
  // params: dodatni parametri sekcije (npr. { view: 'budgets' } za Ekonomija -> Budzeti, REQ-SW-622).
  const selectSection = useCallback((key, params = undefined) => {
    const target = LEGACY_SECTION_ALIASES[key] ?? key;
    setSearchParams((current) => {
      const next = new URLSearchParams({ ...(target === 'overview' ? {} : { tab: target }), ...(params ?? {}) });
      if (resolveMapReturnPath(current, simulationId) || resolveWorldDirectoryReturn(current, simulationId)) next.set(RETURN_PARAM, current.get(RETURN_PARAM));
      return next;
    }, { replace: true });
  }, [setSearchParams, simulationId]);
  useStateSectionKeys(sections, activeKey, selectSection);
  const mapReturnTo = resolveMapReturnPath(searchParams, simulationId);
  const directoryBack = resolveWorldDirectoryReturn(searchParams, simulationId);
  const directoryReturnTo = directoryBack?.to;
  const directoryBackLabel = directoryBack?.label ?? 'Nazad na države';

  // Greška prvog učitavanja: ponovni pokušaj i povratak odakle je igrač došao (mapa ili spisak država).
  if (loadError && !record) {
    return (
      <StyleScope active={desk} className="ks-pending">
        <ErrorState title="Država nije dostupna" message={loadError} onRetry={reload} isRetrying={isLoading}
          action={<GameButton variant="ghost" to={mapReturnTo ?? directoryReturnTo ?? `/simulations/${simulationId}/states`}>
            {mapReturnTo ? 'Nazad na mapu' : directoryBackLabel}
          </GameButton>} />
      </StyleScope>
    );
  }
  if (!record) return <StyleScope active={desk} className="ks-pending"><LoadingState message="Učitavanje države…" /></StyleScope>;

  const { state } = record;
  const series = findStateSeries(statistics, stateId);
  const tiles = buildCommandTiles({
    state, settlement, budgetTrend: resolveMetricTrend(series, 'budget'), territoryTrend: resolveMetricTrend(series, 'territory'), showBudget: !isMine
  });
  const section = defenseDesk ? { key: 'defense', label: 'Ministarstvo odbrane' } : findSection(sections, activeKey) ?? sections[0];
  const defenseLink = canOpenDefense
    ? defenseDeskHref(simulationId, stateId, `/simulations/${simulationId}/states/${stateId}?${searchParams}`) : null;
  const compactDesk = stateDesk || economyDesk || defenseDesk || governmentDesk;
  const ownedLinks = isMine ? buildOwnedStateLinks(multiplayer.ownedStates, stateId, simulationId) : [];
  const scopedLinks = compactDesk ? ownedLinks.map((link) => ({ ...link, to: stateDeskSwitchPath(link.to, defenseDesk ? 'defense' : deskKey) })) : ownedLinks;
  const header = {
    simulationId, state, isMine, memberViewer: isMemberViewer, mapReturnTo, directoryReturnTo, directoryBackLabel, tiles,
    ownedLinks: scopedLinks,
    onEdit: multiplayer.canUseGmTools ? editor.open : null, isOpeningEditor: editor.isOpening,
    onConvertToConfederation: canConvert ? () => setConvertOpen(true) : null
  };
  const groups = groupStateSections(ownPlayState ? sections.filter(({ key }) => key !== 'people') : sections);

  return (
    <ConfederationViewProvider confederationId={state.isConfederation ? state.id : null}>
      <StyleScope active={desk} className={`sc-page state-page state-command${compactDesk ? ' ks-state-desk' : ''}`} style={{ '--state-color': resolveStateColor(state) }} data-tour="page-state">
        {desk ? <StateDeskBar header={header} stateDesk={compactDesk} tour={ownPlayState ? undefined : 'page-state-rail'} groups={groups} activeKey={activeKey} onSelect={selectSection} /> : <StateCommandHeader {...header} />}
        {compactDesk && loadError ? <ErrorState compact title="Prikazani su posljednji dostupni podaci" message={loadError} onRetry={reload} isRetrying={isLoading} /> : null}
        {editor.openError ? <ErrorState compact title="Uređivanje nije dostupno" message={editor.openError} /> : null}
        {/* Clanica ne gradi ambasadu u KF (REQ-SW-659); EmbassyCard se ne nudi na pregledu roditeljske KF. */}
        {desk ? null : <StateSectionNav groups={groups} activeKey={activeKey} onSelect={selectSection} data-tour={ownPlayState ? undefined : 'page-state-rail'} />}
        <div className="sc-content">
          <StateSectionView key={stateDesk && TERRITORY_TABS.includes(section.key) ? 'territory' : section.key} section={section} desk={desk} stateDesk={stateDesk} economyDesk={economyDesk} governmentDesk={governmentDesk} defenseLink={defenseLink} simulationId={simulationId} stateId={stateId} record={record}
            finances={finances} statistics={statistics} summary={headquarters.summary} summaryError={headquarters.summaryError} summaryLoading={headquarters.summaryLoading} isMine={isMine}
            manage={manage} canUseGmTools={multiplayer.canUseGmTools} canManage={sections.some((item) => item.key === 'manage')} onOpenSection={selectSection} />
        </div>
      </StyleScope>
      <StateEditorDialog simulationId={simulationId} editor={editor} />
      {convertOpen ? (
        <ConvertToConfederationModal
          simulationId={simulationId}
          stateId={state.id}
          stateName={state.name}
          stateColor={resolveStateColor(state)}
          onClose={() => setConvertOpen(false)}
          onConverted={(simulation) => {
            setConvertOpen(false);
            const nextId = simulation?.states?.find((entry) => Number(entry.id) === Number(state.id))?.id ?? state.id;
            navigate(`/simulations/${simulationId}/states/${nextId}?tab=confederation`, { replace: true });
            runAction('convert', () => fetchSimulationStateEconomy(simulationId, nextId), 'Država je pretvorena u konfederaciju.');
          }}
        />
      ) : null}
    </ConfederationViewProvider>
  );
}

// SP/MP: tudja drzava = diplomatski pregled (REQ-SW-615); svoja, clan KF i GM = puna stranica (REQ-SW-613, 621, 651).
function SimulationStateEntry() {
  const { simulationId, stateId } = useParams();
  const multiplayer = useMultiplayer();
  if (isForeignDiplomaticView({
    usesSeats: multiplayer.usesSeats,
    ownsState: multiplayer.ownsState,
    isMemberOfConfederation: multiplayer.isMemberOfConfederation,
    stateId
  })) {
    return <DiplomaticStateView />;
  }
  return <SimulationStatePage key={`${simulationId}/${stateId}`} />;
}

export default SimulationStateEntry;
