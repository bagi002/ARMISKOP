// Pregovaracka strategija (plan 7.3): rezervaciona vrednost i ograniceni ustupci kroz najvise tri kruga.
const DISCOUNT_STEP = 0.005;

// Najveci popust koji jos ostavlja EV iznad minimuma; evaluate(discount) vraca { acceptable }.
function resolveReservationDiscount(evaluate, maxDiscount) {
  let reservation = 0;

  for (let discount = DISCOUNT_STEP; discount <= Number(maxDiscount) + 1e-9; discount += DISCOUNT_STEP) {
    if (!evaluate(Number(discount.toFixed(3))).acceptable) break;
    reservation = Number(discount.toFixed(3));
  }

  return reservation;
}

// Popust kruga r: prethodni + popustljivost * (trazeno - prethodni), nikad preko rezervacije.
function resolveConcession({ previousDiscount, requestedDiscount, concessionRate, reservationDiscount }) {
  const previous = Math.max(0, Number(previousDiscount || 0));
  const requested = Math.max(0, Number(requestedDiscount || 0));
  const next = previous + Math.max(0, Number(concessionRate || 0)) * Math.max(0, requested - previous);
  return Number(Math.min(Number(reservationDiscount || 0), Math.max(previous, next)).toFixed(3));
}

// Kodirani razlozi odbijanja (plan 7.2).
const REJECTION_REASONS = Object.freeze({
  CAPACITY: 'Kompanija nema kapacitet za traženu količinu u planskom horizontu.',
  TERM: 'Traženi rok nije izvodljiv ni za manju količinu.',
  ADVANCE: 'Traženi avans je ispod minimuma za klasu kupca.',
  PRICE: 'Ni uz dozvoljene ustupke posao nema minimalnu maržu.',
  BUYER_RISK: 'Kupac je klase D i može kupiti samo uz plaćanje unaprijed.',
  UN: 'UN ograničenje zabranjuje ovu nabavku.',
  FINANCING: 'Kompanija ne može finansirati proizvodnju ni uz plaćanje unaprijed.',
  UNAVAILABLE: 'Proizvod trenutno nije u ponudi.'
});

export { REJECTION_REASONS, resolveConcession, resolveReservationDiscount };
