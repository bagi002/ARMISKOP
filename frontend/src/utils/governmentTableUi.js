import { countJointDecisions, groupJointDecisions } from '../../../shared/government/jointDecisions.js';
import { describeCabinetSeat, buildCabinetRows } from './governmentDeskUi.js';

// Okrugli sto vlade (REQ-SW-1421): premijer na čelu, ministri u smjeru kazaljke na satu.
const SEAT_TITLES = Object.freeze({
  premier: 'Premijer', defense: 'Odbrana', education: 'Prosvjeta', industry: 'Industrija', infrastructure: 'Infrastruktura',
  foreign: 'Spoljni poslovi', finance: 'Finansije', interior: 'Unutrašnji poslovi'
});

const seatTitle = (seat) => SEAT_TITLES[seat.key] ?? seat.role ?? seat.label;

// Jedna oznaka stanja po mjestu: ono što prvo traži igrača. Broj odluka stoji posebno, na inicijalima.
function describeSeatMark(seat, turn) {
  if (seat.drafted) return { tone: 'action', text: 'Nacrt zamjene' };
  if (seat.decisions.length && seat.deadline <= turn) return { tone: 'bad', text: 'Odluka ističe ovaj potez' };
  if (seat.retirement) return { tone: 'warn', text: seat.retirement.label };
  if (seat.decisions.length) return { tone: 'warn', text: Number.isFinite(seat.deadline) ? `Odluka čeka do poteza ${seat.deadline}` : 'Odluka čeka' };
  if (seat.vacant) return seat.managed ? { tone: 'quiet', text: 'Vodi vršilac dužnosti' } : { tone: 'warn', text: 'Nema nosioca' };
  return { tone: 'quiet', text: seat.control?.label ?? (seat.managed ? 'Radi po smjernicama' : 'Na dužnosti') };
}

function buildTableSeats(cabinet, record, draft = {}) {
  return [cabinet.premier, ...cabinet.ministers].filter(Boolean).map((entry, index) => {
    const seat = { ...describeCabinetSeat(entry, record, index), drafted: Boolean(draft[entry.key]) };
    const mark = describeSeatMark(seat, record.turnNumber);
    const count = countJointDecisions(seat.decisions);
    const title = seatTitle(seat);
    return {
      ...seat, title, mark, count,
      person: seat.vacant ? 'Prazno mjesto' : seat.name,
      hint: [seat.label, seat.style, seat.effect, seat.retirement?.text].filter(Boolean).join(' · '),
      ariaLabel: [`${title}: ${seat.vacant ? 'prazno mjesto' : seat.name}`, count ? `odluke na čekanju: ${count}` : '', mark.text, seat.retirement?.text]
        .filter(Boolean).join('. ')
    };
  });
}

// Odluke u sredini stola: najraniji rok prvi, zahtjevi republika kao jedna stavka.
function buildTableDecisions(record) {
  const sorted = [...(record.pendingDecisions ?? [])].sort((left, right) => left.expiresTurn - right.expiresTurn || left.id - right.id);
  return groupJointDecisions(sorted).map((group) => ({
    id: group[0].id,
    post: group[0].post,
    title: group.length > 1 ? `Zahtjevi republika: ${group.length}` : group[0].summary || 'Odluka na čekanju',
    from: SEAT_TITLES[group[0].post] ?? group[0].post,
    deadline: group[0].expiresTurn <= record.turnNumber ? 'rok ovaj potez' : `rok potez ${group[0].expiresTurn}`,
    urgent: group[0].expiresTurn <= record.turnNumber
  }));
}

// Koji prozor traži adresa. Stara adresa samo sa `ministryView` otvara resor koji prvi traži igrača;
// `focusPost` (povratak iz Odbrane) samo vraća fokus na mjesto.
function resolveWindowPost(params, cabinet, record) {
  if (params.get('focusPost')) return null;
  const requested = params.get('cabinetPost');
  const rows = buildCabinetRows(cabinet, record);
  if (requested) return rows.find(({ key }) => key === requested)?.key ?? null;
  return params.get('ministryView') ? rows[0]?.key ?? null : null;
}

export { buildTableDecisions, buildTableSeats, describeSeatMark, resolveWindowPost };
