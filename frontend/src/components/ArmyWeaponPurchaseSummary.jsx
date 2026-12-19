import ArmyPurchaseCapacityNote from './ArmyPurchaseCapacityNote';
import ArmyPurchaseDetailsPreview from './ArmyPurchaseDetailsPreview';
import ArmyPurchaseWeaponStats from './ArmyPurchaseWeaponStats';
import ArmyUnPurchaseLimitNotice from './ArmyUnPurchaseLimitNotice';
import ContractTermsFields from './procurement/ContractTermsFields';
import { categoryLabel } from '../utils/procurementUi';
import { formatRoundedCurrency } from '../utils/displayNumber';

function ArmyWeaponPurchaseSummary({ purchase, draft, groups, terms, onTermsChange, timeline, onFieldChange, onChangeModel, quantityRef, army }) {
  const weapon = purchase.selectedMarketWeapon;
  if (!weapon) return <aside className="army-purchase-order army-purchase-order-empty"><h3>Tvoja narudžbina</h3><p>Izaberi model iz liste.</p><small>Ovdje podešavaš količinu i tražiš ponudu kompanije; raspored u jedinice biraš poslije potpisa.</small></aside>;
  const limit = purchase.maxOrderQuantity ?? 5000;
  const adjustQuantity = (delta) => onFieldChange('quantity', String(Math.max(1, Math.min(5000, (Number(draft.quantity) || 1) + delta))));

  return (
    <aside className="army-purchase-order" aria-label="Tvoja narudžbina">
      <div className="army-purchase-order-heading"><span>Tvoja narudžbina</span><button type="button" className="army-purchase-change" onClick={onChangeModel}>Promijeni model</button></div>
      <h3>{weapon.name}</h3><p className="army-purchase-order-company">{weapon.companyName} · {categoryLabel(weapon.category)}</p>
      <ArmyPurchaseWeaponStats weapon={weapon} quantity={purchase.normalizedQuantity} />
      <dl className="army-purchase-unit-prices">
        <div><dt>Sa stanja / kom.</dt><dd>{weapon.freeStock > 0 ? formatRoundedCurrency(weapon.stockPrice) : 'Nema na stanju'}</dd></div>
        <div><dt>Proizvodnja / kom.</dt><dd>{weapon.canProduce ? formatRoundedCurrency(weapon.price) : 'Nema proizvodnje'}</dd></div>
      </dl>
      <div className="army-purchase-order-fields">
        <label htmlFor="army-purchase-quantity">Količina</label>
        <div className="army-purchase-quantity"><button type="button" aria-label="Smanji količinu" disabled={Number(draft.quantity) <= 1} onClick={() => adjustQuantity(-1)}>−</button>
          <input ref={quantityRef} id="army-purchase-quantity" type="number" min={1} max={5000} step={1} value={draft.quantity} onChange={(event) => onFieldChange('quantity', event.target.value)} />
          <button type="button" aria-label="Povećaj količinu" disabled={Number(draft.quantity) >= 5000} onClick={() => adjustQuantity(1)}>+</button>
          <span>komada</span></div>
        <ArmyPurchaseCapacityNote weapon={weapon} limit={purchase.maxOrderQuantity} exceeds={purchase.exceedsCapacity} onMax={() => onFieldChange('quantity', String(Math.max(1, limit)))} />
        <p className="ui-muted">Jedinice koje primaju naoružanje biraš poslije potpisa ugovora.</p>
      </div>
      <ArmyPurchaseDetailsPreview purchase={purchase} />
      <ArmyUnPurchaseLimitNotice policy={army?.unPurchasePolicy} category={weapon.category} categoryLabel={categoryLabel(weapon.category)}
        quantity={purchase.normalizedQuantity} stateName={army?.stateName ?? ''} />
      <details className="army-purchase-disclosure"><summary>Rok, avans i popust <span>Opciono</span></summary>
        <ContractTermsFields terms={terms} onChange={onTermsChange} timeline={timeline} />
      </details>
    </aside>
  );
}

export default ArmyWeaponPurchaseSummary;
