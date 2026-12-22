import { issueUnitOrder } from '../../../api/simulationMovementApi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { runForGroups } from '../../../utils/mapOrderUi';
import { GameButton, GameTabs } from '../../ui';

const describeOutcome = (mode) => (mode.moves.length
  ? { count: `${mode.moves.length} izmj.`, result: mode.farBefore === mode.farAfter ? `dalekih ${mode.farAfter}` : `dalekih ${mode.farBefore} → ${mode.farAfter}` }
  : { count: 'Nema izmjena', result: '' });

const NOTES = Object.freeze({
  light: 'Jedinica ostaje u svom gradu. Automatski naziv dobija broj u novoj formaciji.',
  full: 'Jedinica ostaje u svom gradu. Automatski naziv dobija broj u novoj formaciji.',
  relocate: 'Jedinice kreću na kraju poteza. Rezervni sastav, jedinice u bici i one koje su već na putu ostaju gdje jesu.'
});

// Reorganizacija (REQ-SW-1376): načini sa ishodom, pa stavke izabranog načina i jedna primjena za sve prihvaćene.
function ArmyMapReorganization({ reorganization, formations, simulationId, isSaving, onBatch }) {
  const { mapUnits, positions, selection } = formations;
  const { acceptedIds, choose, levelKey, levels, mode, modes, moves, setLevel, toggle } = reorganization;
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
    <section className="ks-panel ks-army-map-plan" aria-label="Reorganizacija">
      <header>
        <h2>Reorganizacija</h2>
        {levels.length > 1 ? <GameTabs asFilter label="Nivo reorganizacije" tabs={levels} activeKey={levelKey} onChange={setLevel} /> : null}
        {mode ? <GameButton size="small" variant="ghost" onClick={() => choose(null)}>Odustani</GameButton> : null}
      </header>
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
          <ul className="ks-army-map-moves" aria-label="Predložene izmjene">
            {moves.map((move) => (
              <li key={move.memberId}>
                <input type="checkbox" checked={acceptedIds.has(move.memberId)} aria-label={`Prihvati: ${move.name}`} onChange={() => toggle(move.memberId)} />
                <button type="button" className="ks-formation-pick" title="Izaberi jedinicu na karti" onClick={() => selection.replace([move.memberId])}>{move.name}</button>
                <span>{formatKm(move.kmBefore)} → {formatKm(move.kmAfter)}</span>
                <small>{mode.key === 'relocate' ? `${move.fromCity} → ${move.cityName} · put ${formatKm(move.travelKm)}` : `${move.fromName} → ${move.toName}`}</small>
              </li>
            ))}
          </ul>
          <footer>
            <small>{NOTES[mode.key]} General sa uključenom reorganizacijom može ovo kasnije promijeniti.</small>
            <GameButton variant="primary" disabled={isBusy || accepted.length === 0} onClick={apply}>
              {mode.key === 'relocate' ? 'Izdaj naređenja' : 'Primijeni'} ({accepted.length})
            </GameButton>
          </footer>
        </>
      ) : <p className="ui-muted">{modes.some((entry) => entry.moves.length) ? 'Izaberi način da na karti vidiš vojsku poslije izmjena. Ništa se ne mijenja dok ne potvrdiš.' : 'Formacije su raspoređene najbolje što se može sa sadašnjim jedinicama i gradovima.'} Za prostor jedne brigade ili divizije prvo je izaberi u spisku.</p>}
      {mapUnits.notice ? <p className="is-warn" role="status">{mapUnits.notice}</p> : null}
      {mapUnits.message ? <p className="is-short" role="alert">{mapUnits.message}</p> : null}
    </section>
  );
}

export default ArmyMapReorganization;
