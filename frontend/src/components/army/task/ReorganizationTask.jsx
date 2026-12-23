import { useState } from 'react';
import { issueUnitOrder } from '../../../api/simulationMovementApi';
import { runForGroups } from '../../../utils/mapOrderUi';
import { GameButton, GameTabs } from '../../ui';
import { ReorganizationFormations, ReorganizationMoves } from './ReorganizationLists';
import TaskPanel from './TaskPanel';

const describeOutcome = (mode) => (mode.moves.length
  ? { count: `${mode.moves.length} izmj.`, result: mode.farBefore === mode.farAfter ? `dalekih ${mode.farAfter}` : `dalekih ${mode.farBefore} → ${mode.farAfter}` }
  : { count: 'Nema izmjena', result: '' });

const NOTES = Object.freeze({
  light: 'Jedinica ostaje u svom gradu. Automatski naziv dobija broj u novoj formaciji.',
  full: 'Jedinica ostaje u svom gradu. Automatski naziv dobija broj u novoj formaciji.',
  relocate: 'Jedinice kreću na kraju poteza. Rezervni sastav, jedinice u bici i one koje su već na putu ostaju gdje jesu.'
});
const LISTS = Object.freeze([
  { key: 'moves', label: 'Izmjene', hint: 'Svaka izmjena posebno; skini kvačicu sa one koju ne želiš' },
  { key: 'formations', label: 'Po formacijama', hint: 'Broj podređenih, raspon i koliko ih je daleko, sada i poslije' }
]);

// Reorganizacija (REQ-SW-1376, REQ-SW-1417): načini sa ishodom, pa stavke izabranog načina i jedna primjena za sve prihvaćene.
function ReorganizationTask({ work, reorganization, simulationId, isSaving, onBatch }) {
  const { formations, back, panelRef } = work;
  const { mapUnits, positions, selection } = formations;
  const { acceptedIds, after, before, choose, levelKey, levels, mode, modes, moves, setLevel, toggle } = reorganization;
  const [list, setList] = useState('moves');
  const isBusy = isSaving || mapUnits.isBusy;
  const accepted = moves.filter((move) => acceptedIds.has(move.memberId));
  const relocate = () => {
    const nodeById = new Map(mapUnits.nodes.map((node) => [node.id, node]));
    const orders = new Map(accepted.map((move) => [move.memberId, move]));
    return mapUnits.runTask(() => runForGroups(accepted.map((move) => nodeById.get(move.memberId)).filter(Boolean),
      (node) => issueUnitOrder(simulationId, node.armyId, node.id, { type: orders.get(node.id).type, targetCityId: orders.get(node.id).cityId })));
  };
  const apply = async () => {
    if (mode.key === 'relocate') await relocate();
    else await onBatch({ action: 'move', moves: accepted.map((move) => ({ groupId: move.memberId, parentGroupId: move.toId })) });
    choose(null);
  };
  return (
    <TaskPanel ref={panelRef} task="reorganize" className="ks-army-map-plan" title="Reorganizacija" backLabel="Formacije" onBack={back}
      note={modes.some((entry) => entry.moves.length) || !positions ? 'Izaberi način i na karti vidi vojsku poslije izmjena. Ništa se ne mijenja dok ne potvrdiš.' : 'Formacije su raspoređene najbolje što se može sa sadašnjim jedinicama i gradovima.'}
      footer={mode ? (
        <>
          <small>{NOTES[mode.key]} General sa uključenom reorganizacijom može ovo kasnije promijeniti.</small>
          <GameButton onClick={() => choose(null)}>Odustani</GameButton>
          <GameButton variant="primary" disabled={isBusy || accepted.length === 0} onClick={apply}>{mode.key === 'relocate' ? 'Izdaj naređenja' : 'Primijeni'} ({accepted.length})</GameButton>
        </>
      ) : null}>
      {levels.length > 1 ? <div className="ks-task-level"><span>Šta se pomjera</span><GameTabs asFilter label="Nivo reorganizacije" tabs={levels} activeKey={levelKey} onChange={setLevel} /></div> : null}
      {positions ? (
        <div className="ks-army-map-modes" role="group" aria-label="Način reorganizacije">
          {modes.map((entry) => {
            const { count, result } = describeOutcome(entry);
            return (
              <button key={entry.key} type="button" aria-pressed={mode?.key === entry.key} disabled={!entry.moves.length} title={entry.hint} onClick={() => choose(entry.key)}>
                <strong>{entry.label}</strong><span>{count}</span><span>{result}</span>
              </button>
            );
          })}
        </div>
      ) : <p className="ui-muted">Prijedlog traži kartu partije.</p>}
      {mode ? (
        <>
          <GameTabs asFilter label="Pregled prijedloga" tabs={LISTS} activeKey={list} onChange={setList} />
          {list === 'moves' ? <ReorganizationMoves moves={moves} mode={mode} acceptedIds={acceptedIds} onToggle={toggle} onChoose={(id) => selection.replace([id])} />
            : <ReorganizationFormations before={before} after={after} isUnits={levelKey === 'units'} />}
        </>
      ) : null}
      {mapUnits.notice ? <p className="is-warn" role="status">{mapUnits.notice}</p> : null}
      {mapUnits.message ? <p className="is-short" role="alert">{mapUnits.message}</p> : null}
    </TaskPanel>
  );
}

export default ReorganizationTask;
