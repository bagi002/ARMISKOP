import { useMultiplayer } from '../../context/MultiplayerContext';
import useSeatPicker from '../../hooks/useSeatPicker';
import { describeLostSeat } from '../../utils/partyEntryUi';
import { ConfirmDialog, ErrorState, GameButton, ViewState } from '../ui';
import PartyEntryFrame from './PartyEntryFrame';
import LobbyJoinPanel from './LobbyJoinPanel';
import SeatRow from './SeatRow';

// Ekran "Izaberi igrača" (REQ-SW-583, REQ-SW-962): ko je igrač, koje države vodi, stanje mjesta i prisustvo na mreži.
function MultiplayerSeatPicker() {
  const { simulationId, simulationName, mode, chooseSeat, statesOfPlayer, lostSeat } = useMultiplayer();
  const picker = useSeatPicker(simulationId, chooseSeat);
  const { busySeat, failure, rowRefs } = picker;

  return (
    <PartyEntryFrame simulationName={simulationName} mode={mode} title="Izaberi igrača"
      summary="Upravljaš samo državama, vojskama i gradovima izabranog igrača. Izbor se pamti na ovom računaru."
      hints="↑ ↓ izbor · Enter ulazak">
      {lostSeat ? <p className="pe-notice" role="alert">{describeLostSeat(lostSeat, false)}</p> : null}
      {failure ? (
        <ErrorState compact title="Ulazak nije uspio" message={failure.message} isRetrying={picker.takingId === failure.seat.id}
          onRetry={() => picker.take(failure.seat, failure.force)} />
      ) : null}
      <ViewState isLoading={picker.isRetrying || (!picker.hasLoaded && !picker.loadError)} error={picker.loadError} hasData={picker.hasLoaded}
        isEmpty={!picker.seats.length} loadingMessage="Učitavanje igrača…" errorTitle={picker.hasLoaded ? 'Spisak igrača nije osvježen' : 'Spisak igrača nije učitan'} onRetry={picker.retry}
        empty={{ title: 'Partija nema igrača', message: 'Za ovu partiju nije sačuvan nijedan igrač.' }}>
        {() => (
          <ul className="pe-list" aria-label="Igrači">
            {picker.seats.map((seat, index) => (
              <SeatRow key={seat.id} ref={(element) => { rowRefs.current[index] = element; }} seat={seat} states={statesOfPlayer(seat.id)}
                isSelected={index === picker.selectedIndex} isTaking={picker.takingId === seat.id}
                onSelect={() => picker.setSelectedIndex(index)} onTake={picker.take} />
            ))}
          </ul>
        )}
      </ViewState>
      <LobbyJoinPanel simulationId={simulationId} />
      <div className="pe-actions"><GameButton to="/simulations" variant="ghost">Učitaj drugu partiju</GameButton></div>
      <ConfirmDialog
        isOpen={Boolean(busySeat)}
        title="Mjesto je zauzeto"
        message={busySeat ? `Igrač „${busySeat.name}“ je aktivan na drugom računaru. Ako preuzmeš mjesto, taj računar se vraća na izbor igrača.` : ''}
        confirmLabel="Preuzmi mjesto"
        tone="red"
        onConfirm={picker.confirmBusySeat}
        onCancel={picker.cancelBusySeat}
      />
    </PartyEntryFrame>
  );
}

export default MultiplayerSeatPicker;
