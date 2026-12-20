import { buildBuyerFacts } from '../../utils/marketScreenUi';
import { FormField, GameButton } from '../ui';

// Zaglavlje vojnog marketa u varijanti Štab (REQ-SW-1050, obrazac spiska vojski iz REQ-SW-957): naslov bez imena
// partije (ono je u HUD-u), izbor države kupca i radnje desno, a činjenice kupca u jednom redu ispod
// (budžet, obaveze narednih 8 poteza, slobodno, dospjelo i zabrana UN-a; REQ-SW-160, REQ-SW-163).
function MarketCommandHead({ simulationId, buyers, buyerStateId, buyer, armyTarget, armyReturn, isLoading = false, openNegotiations, onBuyerChange, onArmyChange, onOpenNegotiations, desk = false }) {
  const facts = buildBuyerFacts(buyer);
  return (
    <header className="market-head">
      <div className="market-head-identity">
        <div className="market-head-title">
          {desk ? null : <span className="ui-eyebrow">Nabavka</span>}
          <h1 className="ui-title">{desk ? 'Nabavka' : 'Vojni market'}</h1>
          {desk ? null : <p className="ui-muted">Izaberi naoružanje i klikni „Naruči“: kompanija šalje ponudu, a ti pregovaraš o cijeni, avansu i roku.</p>}
        </div>
        <div className="market-head-actions">
          {armyReturn ? <GameButton size="small" to={armyReturn}>Nazad u dosije vojske</GameButton> : null}
          <FormField label="Kupuješ za" className="market-buyer-field">
            <select value={buyerStateId ?? ''} onChange={(event) => onBuyerChange(event.target.value)}>
              <option value="">Samo pregled</option>
              {buyers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
            </select>
          </FormField>
          {desk && buyerStateId && armyTarget ? (
            <FormField label="Vojska za nabavku" className="market-buyer-field">
              <select value={armyTarget.armyId} disabled={!armyTarget.armies.length} onChange={(event) => onArmyChange(event.target.value)}>
                {armyTarget.armies.length === 0 ? <option value="">Nema vojske kupca</option> : null}
                {armyTarget.armies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </FormField>
          ) : null}
          {openNegotiations > 0 ? <GameButton onClick={onOpenNegotiations}>Otvoreni pregovori: {openNegotiations}</GameButton> : null}
          {buyer ? <GameButton variant="ghost" to={`/simulations/${simulationId}/states/${buyerStateId}?tab=armies`}>Vojske države</GameButton> : null}
        </div>
      </div>
      {facts.length > 0 ? (
        <dl className="market-head-facts" aria-label={`Kupac: ${buyer.name ?? ''}`.trim()}>
          {facts.map((fact) => (
            <div key={fact.key} className={fact.tone === 'red' ? 'is-alert' : undefined}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="ui-muted market-head-hint">
          {isLoading && buyerStateId ? 'Učitavanje podataka kupca…' : desk ? 'Bez izabranog kupca ponude služe za pregled.' : 'Izaberi državu kupca da bi naručivao i raspisivao tendere. Bez kupca market je samo pregled.'}
        </p>
      )}
    </header>
  );
}

export default MarketCommandHead;
