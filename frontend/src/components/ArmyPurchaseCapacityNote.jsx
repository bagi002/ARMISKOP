import { formatRoundedNumber } from '../utils/displayNumber';

// Najvise komada koje kompanija moze da isporuci: slobodna zaliha + slobodan kapacitet u narednih 16 poteza (REQ-SW-224);
// upit iznad toga nije blokiran jer je signal traznje za prosirenje kapaciteta (REQ-SW-225).
function ArmyPurchaseCapacityNote({ weapon, limit, exceeds, onMax }) {
  if (limit === null || limit === undefined) return null;
  const stock = Math.max(0, Number(weapon.freeStock || 0));
  const produced = Math.max(0, Number(weapon.producibleUnits || 0));
  if (limit <= 0) {
    return <p className="army-purchase-capacity is-blocked" role="status">Kompanija trenutno ne može da isporuči nijedan komad: nema zalihe ni slobodnog kapaciteta u narednih 16 poteza. Upit će biti odbijen, ali se bilježi kao potražnja i podstiče kompaniju da proširi kapacitet.</p>;
  }
  return (
    <p className={`army-purchase-capacity${exceeds ? ' is-exceeded' : ''}`} role={exceeds ? 'alert' : 'status'}>
      Najviše možeš naručiti <strong>{formatRoundedNumber(limit)} kom.</strong>
      <span> ({formatRoundedNumber(stock)} sa stanja + {formatRoundedNumber(produced)} iz proizvodnje u narednih 16 poteza)</span>
      <button type="button" className="army-purchase-capacity-max" onClick={onMax}>Postavi najviše</button>
      {weapon.negotiationHeldUnits > 0 ? <span className="army-purchase-capacity-hint"> {formatRoundedNumber(weapon.negotiationHeldUnits)} kom. je rezervisano u otvorenim pregovorima i računa se kao već naručeno.</span> : null}
      {exceeds ? <span className="army-purchase-capacity-hint"> Višak preko maksimuma kompanija ne može isporučiti, ali upit se bilježi kao potražnja.</span> : null}
    </p>
  );
}

export default ArmyPurchaseCapacityNote;
