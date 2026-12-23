import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useActiveState from '../../hooks/useActiveState';
import useMapPreview from '../../hooks/useMapPreview';
import useStateSettlement from '../../hooks/useStateSettlement';
import useTurnTasks from '../../hooks/useTurnTasks';
import { buildTaskRows } from '../../utils/headquartersDecisionUi';
import { headquartersReturnHref } from '../../utils/headquartersReturnUi';
import { buildOtherStates, buildTaskRegisters } from '../../utils/headquartersTasksUi';
import ConfederationSpend from './ConfederationSpend';
import DispatchFeed from './DispatchFeed';
import HeadquartersDesk from './HeadquartersDesk';
import InboundMailQueue from './InboundMailQueue';
import MapPreview from './MapPreview';
import ModeGuide from './ModeGuide';
import StateHeading from './StateHeading';
import TaskQueue from './TaskQueue';

// Konfederacija na karti obuhvata i teritoriju svojih clanica.
function findMapState(states, stateId) {
  const state = states?.find((entry) => Number(entry.id) === Number(stateId));
  return state ? { ...state, members: states.filter((entry) => Number(entry.confederationId) === Number(stateId)) } : null;
}

// Srediste igraca u SP i MP (REQ-SW-602, REQ-SW-954): drzava kao naslov, lijevo zadaci i vijesti, desno karta.
// Red zadataka se ucitava prvi; karta i budzet poslije obracuna su veci zahtjevi i cekaju njega.
function PlayerHeadquarters({ simulation, simulationId, chronicle, desk = false }) {
  const { pathname, search } = useLocation();
  const multiplayer = useMultiplayer();
  const { player, ownedStates, status } = multiplayer;
  const { activeState } = useActiveState(simulationId, pathname, ownedStates);
  const tasks = useTurnTasks(simulationId);
  const { summary, summaryLoading, summaryError, reloadSummary, groups } = tasks;
  const isSettled = Boolean(summary || summaryError);
  const preview = useMapPreview(simulationId, { enabled: isSettled, seat: player.id, turnNumber: simulation.turnNumber });
  const settlement = useStateSettlement(simulationId, activeState?.id ?? null, { enabled: isSettled });

  const turnNumber = status?.turnNumber ?? simulation.turnNumber;
  const rows = buildTaskRows(groups, { simulationId, turnNumber, getReturn: (key) => headquartersReturnHref({ simulationId, search }, key) });
  const rowGroups = groups.map((group) => ({ ...group, items: rows.filter((row) => row.group === group.key) }));
  const state = useMemo(() => findMapState(simulation.states, activeState?.id), [activeState?.id, simulation.states]);

  const heading = (
    <StateHeading title={activeState?.name ?? player.name} color={state?.color} settlement={settlement}
      otherStates={buildOtherStates({ ownedStates, activeState, groups, states: simulation.states, simulationId })}
      economyTo={activeState ? `/simulations/${simulationId}/states/${activeState.id}?tab=economy` : null} />
  );
  const queue = {
    summary, rows, groups: rowGroups, registers: buildTaskRegisters(summary, simulationId), isLoading: summaryLoading || !isSettled, error: summaryError, onRetry: reloadSummary,
    hasStates: Boolean(activeState), showState: (ownedStates?.length ?? 0) > 1,
    hasProposals: Boolean(status?.proposals?.length),
    onOpenInbox: (id) => multiplayer.setInboxOpen(true, id),
    onHide: tasks.hideTasks, onRestore: tasks.restoreTasks, hiddenCount: tasks.hiddenCount
  };
  const stale = Boolean(multiplayer.connectionError || multiplayer.turnChanged || summaryError);

  return (
    <>
      {desk ? (
        <HeadquartersDesk {...queue} heading={heading} simulationId={simulationId} mode={simulation.mode}
          stale={stale} state={state} preview={preview} chronicle={chronicle} />
      ) : (
        <>
          {heading}
          <div className="hq-columns">
            <div className="hq-column">
              <TaskQueue {...queue} />
              <DispatchFeed chronicle={chronicle} simulationId={simulationId} />
            </div>
            <div className="hq-column">
              <MapPreview simulationId={simulationId} state={state} preview={preview} />
              <ConfederationSpend notices={summary?.parentConfederations} simulationId={simulationId} />
            </div>
          </div>
          <ModeGuide mode={simulation.mode} />
        </>
      )}
      <InboundMailQueue simulationId={simulationId} summary={summary} turnNumber={turnNumber} />
    </>
  );
}

export default PlayerHeadquarters;
