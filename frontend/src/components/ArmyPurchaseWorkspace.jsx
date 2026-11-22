import { useRef, useState } from 'react';
import ArmyWeaponMarketPicker from './ArmyWeaponMarketPicker';
import ArmyWeaponPurchaseSummary from './ArmyWeaponPurchaseSummary';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { GameButton } from './ui';


function ArmyPurchaseWorkspace({ purchase, draft, groups, army, terms, onTermsChange, timeline, onFieldChange,
  selectedCategory, onCategoryChange, sortKey, onSortChange, weapons, isLoading, loadError, onRetry, isBusy, error, onSubmit }) {
  const [mobileCatalog, setMobileCatalog] = useState(true);
  const searchRef = useRef(null);
  const quantityRef = useRef(null);
  const selectModel = (value) => {
    onFieldChange('productId', value);
    setMobileCatalog(false);
    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => quantityRef.current?.focus());
  };
  const changeModel = () => {
    setMobileCatalog(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  };
  const selected = purchase.selectedMarketWeapon;
  const showMobileCatalog = mobileCatalog || !selected;

  return (
    <form className={`army-purchase-workspace ${showMobileCatalog ? 'show-catalog' : 'show-order'}`} onSubmit={onSubmit}>
      <fieldset className="army-purchase-body" disabled={isBusy} aria-label="Nacrt narudzbine">
        <ArmyWeaponMarketPicker unPurchasePolicy={army?.unPurchasePolicy} selectedCategory={selectedCategory} sortKey={sortKey}
          weapons={weapons} selectedWeaponId={Number(draft.productId)} onCategoryChange={onCategoryChange} onSortChange={onSortChange}
          onSelect={selectModel} searchRef={searchRef} timeline={timeline} isLoading={isLoading} loadError={loadError} onRetry={onRetry} />
        <ArmyWeaponPurchaseSummary purchase={purchase} draft={draft} groups={groups} army={army} terms={terms} onTermsChange={onTermsChange}
          timeline={timeline} onFieldChange={onFieldChange} onChangeModel={changeModel} quantityRef={quantityRef} />
      </fieldset>
      <footer className="army-purchase-footer">
        <div className="army-purchase-footer-copy">
          {error ? <p className="form-message error" role="alert">{error}</p> : selected ? <>
            <strong>{selected.name} · {purchase.normalizedQuantity || '—'} kom.</strong>
            <span>{!purchase.canSubmit ? purchase.submitHint : purchase.exceedsCapacity
              ? 'Iznad kapaciteta: kompanija ce odbiti ili ponuditi manje, a upit biljezi kao potraznju.'
              : `Procjena ${formatRoundedCurrency(purchase.totalPurchaseCost)}`}</span>
          </> : <><strong>Izaberi naoruzanje iz liste</strong><span>Poeni i karakteristike prikazani su po komadu.</span></>}
        </div>
        {selected ? <GameButton className="army-purchase-mobile-next" onClick={() => {
          setMobileCatalog(false); requestAnimationFrame(() => quantityRef.current?.focus());
        }}>Nastavi narudzbinu →</GameButton> : null}
        <GameButton variant="primary" className="army-purchase-submit" type="submit" disabled={isBusy || !purchase.canSubmit}>
          {isBusy ? 'Kompanija razmatra...' : purchase.exceedsCapacity ? 'Posalji upit →' : 'Zatrazi ponudu →'}
        </GameButton>
      </footer>
    </form>
  );
}

export default ArmyPurchaseWorkspace;
