import CabinetTableCentre from './CabinetTableCentre';
import CabinetTableSeat from './CabinetTableSeat';

const STEPS = Object.freeze({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 });

// Okrugli sto vlade (REQ-SW-1421). Redoslijed u dokumentu je redoslijed oko stola, pa Tab i strelice idu ukrug od premijera.
function CabinetTable({ seats, decisions, reshuffle, canEdit, shortageOf, onOpen, onPick, tableRef, centreRef }) {
  const move = (event) => {
    const step = STEPS[event.key];
    const buttons = Array.from(tableRef.current?.querySelectorAll('[data-post]') ?? []).filter((button) => !button.disabled);
    const index = buttons.indexOf(document.activeElement);
    if (!step || index < 0) return;
    event.preventDefault();
    buttons[(index + step + buttons.length) % buttons.length].focus();
  };
  return (
    <div className="ks-table" ref={tableRef}>
      <div className="ks-table-top" aria-hidden="true" />
      <ol className="ks-table-seats" aria-label="Sastav vlade" onKeyDown={move}>
        {seats.map((seat) => (
          <CabinetTableSeat key={seat.key} seat={seat} shortage={shortageOf(seat.key)} onOpen={onOpen} onPick={onPick}
            locked={reshuffle.active && (seat.isPremier || (seat.vacant && !seat.drafted))} canPick={canEdit && seat.vacant && !reshuffle.active} />
        ))}
      </ol>
      <CabinetTableCentre decisions={decisions} reshuffle={reshuffle} sectionRef={centreRef} onOpen={(post) => onOpen({ key: post })}
        total={seats.length} filled={seats.filter(({ vacant }) => !vacant).length} managed={seats.filter(({ managed }) => managed).length} />
    </div>
  );
}

export default CabinetTable;
