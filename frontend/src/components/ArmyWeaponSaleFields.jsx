import ArmyTransferTargetPicker from './ArmyTransferTargetPicker';
import { STATE_SALE_FACTOR_MAX_PERCENT, STATE_SALE_FACTOR_MIN_PERCENT, formatSaleMoney } from '../utils/armyWeaponSaleUi';

function ArmyWeaponSaleFields({ mode, draft, targets, quote, sellerBudget, buyerBudget, onFieldChange }) {
  const isStateSale = mode === 'state';
  const hasEnoughBuyerBudget = !isStateSale || !draft.buyerArmyId || quote.total <= buyerBudget;

  return (
    <>
      {isStateSale ? (
        <>
          <ArmyTransferTargetPicker
            targets={targets}
            groupOptions={targets.targetArmyGroups}
            targetGroupId={draft.buyerGroupId}
            onTargetGroupChange={(value) => onFieldChange('buyerGroupId', value)}
            groupLabel="Grupa u vojsci kupca"
            rootOptionLabel="Podrazumijevana grupa kupca (rezerva)"
            groupEmptyMessage="Vojska kupca nema grupe; naoružanje ide u njenu podrazumijevanu grupu."
          />
          <label className="army-sale-factor">
            Cijena: {draft.factorPercent}% tržišne cijene
            <input
              type="range"
              min={STATE_SALE_FACTOR_MIN_PERCENT}
              max={STATE_SALE_FACTOR_MAX_PERCENT}
              step={1}
              value={draft.factorPercent}
              onChange={(event) => onFieldChange('factorPercent', Number(event.target.value))}
            />
            <span className="ui-muted">
              {STATE_SALE_FACTOR_MIN_PERCENT}% (popust) - 100% (tržišna cijena) - {STATE_SALE_FACTOR_MAX_PERCENT}% (premija)
            </span>
          </label>
        </>
      ) : null}

      <dl className="army-sale-quote">
        <div>
          <dt>Tržišna vrijednost</dt>
          <dd>{formatSaleMoney(quote.marketValue)}</dd>
        </div>
        <div>
          <dt>Prodavac dobija ({quote.factorPercent}%)</dt>
          <dd><strong>{formatSaleMoney(quote.total)}</strong></dd>
        </div>
        <div>
          <dt>Budžet prodavca poslije prodaje</dt>
          <dd>{formatSaleMoney(sellerBudget + quote.total)}</dd>
        </div>
        {isStateSale && draft.buyerArmyId ? (
          <div className={hasEnoughBuyerBudget ? '' : 'is-negative'}>
            <dt>Budžet kupca poslije kupovine</dt>
            <dd>{formatSaleMoney(buyerBudget - quote.total)}</dd>
          </div>
        ) : null}
      </dl>
      {!hasEnoughBuyerBudget ? <p className="so-note is-error">Država kupac nema dovoljno budžeta za ovu cijenu.</p> : null}
    </>
  );
}

export default ArmyWeaponSaleFields;
