// Tezina glasa clanice KF (REQ-SW-897): umjesto "1 republika = 1 glas" clanica ima poslanike prema snazi.
// Snaga clanice (0..100, REQ-SW-671/685; prosjecna clanica ima 50) daje broj poslanika:
//   poslanici = max(1, round(snaga / SEAT_STRENGTH_STEP)) -> 1..10, prosjecna clanica 5.
// Bez podatka o snazi vazi prosjek, pa su sve clanice jednake kao ranije.
const SEAT_STRENGTH_STEP = 10;
const DEFAULT_MEMBER_STRENGTH = 50;
const MIN_SEATS = 1;

function resolveMemberSeats(strength) {
  const value = Number(strength);
  const bounded = Math.max(0, Math.min(100, Number.isFinite(value) ? value : DEFAULT_MEMBER_STRENGTH));
  return Math.max(MIN_SEATS, Math.round(bounded / SEAT_STRENGTH_STEP));
}

// Bez izracunatih poslanika (stari pozivi i testovi) clanica ima jedan glas.
function seatsOf(member) {
  const seats = Number(member?.seats);
  return Number.isFinite(seats) && seats >= MIN_SEATS ? Math.floor(seats) : MIN_SEATS;
}

function sumSeats(ballots) {
  return ballots.reduce((sum, ballot) => sum + seatsOf(ballot), 0);
}

function describeSeats(seats) {
  const count = Math.max(MIN_SEATS, Math.floor(Number(seats) || MIN_SEATS));
  return `${count} ${count === 1 ? 'poslanik' : 'poslanika'}`;
}

export { DEFAULT_MEMBER_STRENGTH, MIN_SEATS, SEAT_STRENGTH_STEP, describeSeats, resolveMemberSeats, seatsOf, sumSeats };
