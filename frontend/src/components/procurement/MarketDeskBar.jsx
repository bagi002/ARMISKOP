import { DeskContext } from '../../context/DeskContextSlot';
import { marketReturnLabel } from '../../utils/marketArmyContext';
import { buildBuyerFacts } from '../../utils/marketScreenUi';
import { ModuleBar } from '../komanda';
import { GameButton } from '../ui';

const TONES = { red: 'bad' };

// Nabavka u jednom redu (REQ-SW-1342, REQ-SW-1348): kartice, kupac i vojska, pa kasa i obaveze. Povratak u dosije vojske
// stoji u drugoj traci, a otvoreni pregovori su radnja samo dok čekaju odgovor.
function MarketDeskBar({
  simulationId, tabs, buyers, buyerStateId, buyer, armyTarget, armyReturn, isLoading = false, openNegotiations,
  onBuyerChange, onArmyChange, onOpenNegotiations
}) {
  const facts = buildBuyerFacts(buyer).map((fact) => ({ ...fact, tone: TONES[fact.tone] }));
  const hint = isLoading && buyerStateId ? 'Učitavanje podataka kupca…' : 'Bez izabranog kupca ponude služe za pregled.';
  return (
    <>
      {armyReturn ? <DeskContext><GameButton size="small" to={armyReturn}>{marketReturnLabel(armyReturn)}</GameButton></DeskContext> : null}
      <ModuleBar title="Nabavka" hideTitle tabs={tabs} facts={facts} factsLabel={buyer ? `Kupac: ${buyer.name ?? ''}`.trim() : undefined}
        className="ks-market-bar">
        {facts.length ? null : <p className="ks-tone-quiet">{hint}</p>}
        {openNegotiations > 0 ? <GameButton size="small" onClick={onOpenNegotiations}>Otvoreni pregovori: {openNegotiations}</GameButton> : null}
        <label className="ks-bar-field">
          <span>Kupuješ za</span>
          <select value={buyerStateId ?? ''} onChange={(event) => onBuyerChange(event.target.value)}>
            <option value="">Samo pregled</option>
            {buyers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select>
        </label>
        {buyerStateId && armyTarget ? (
          <label className="ks-bar-field">
            <span title="Vojska za nabavku">Vojska<span className="visually-hidden"> za nabavku</span></span>
            <select value={armyTarget.armyId} disabled={!armyTarget.armies.length} onChange={(event) => onArmyChange(event.target.value)}>
              {armyTarget.armies.length === 0 ? <option value="">Nema vojske kupca</option> : null}
              {armyTarget.armies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        ) : null}
        {buyer ? <GameButton size="small" variant="ghost" to={`/simulations/${simulationId}/states/${buyerStateId}?tab=armies`}>Vojske države</GameButton> : null}
      </ModuleBar>
    </>
  );
}

export default MarketDeskBar;
