import { useRef, useState } from 'react';
import useInvalidFocus from '../../hooks/useInvalidFocus';
import { createEmptyTerms, toDesiredTerms, toTargetPayload } from '../../utils/contractTermsUi';
import { validateContractRequest, withoutError } from '../../utils/marketFormValidation';
import { summarizeRequestTerms } from '../../utils/negotiationChangeUi';
import { categoryLabel, formatInteger, formatLeadTime, formatMoney } from '../../utils/procurementUi';
import { ErrorState, GameButton } from '../ui';
import ArmyTargetFields from './ArmyTargetFields';
import ContractTermsFields from './ContractTermsFields';
import ProcurementDetailHead from './ProcurementDetailHead';
import ProductArt from './ProductArt';
import QuantityField from './QuantityField';

const OPTIONAL_FIELDS = ['advancePercent', 'discountPercent'];

// Pregled ponude u istom zaglavlju detalja kao tender, pregovor i ugovor (REQ-SW-1050).
function offerFacts(offer) {
  return [
    { key: 'stock', label: 'Sa stanja', value: offer.freeStock > 0 ? `${formatMoney(offer.stockPrice)} · ${formatInteger(offer.freeStock)} kom` : 'nema robe' },
    { key: 'production', label: 'Iz proizvodnje', value: offer.canProduce ? formatMoney(offer.price) : 'bez nove proizvodnje' },
    { key: 'lead', label: 'Rok', value: formatLeadTime(offer) }
  ];
}

// Zahtev za ponudu ugovora sa marketa: vojska kupca, kolicina i zeljeni uslovi (REQ-SW-161).
// REQ-SW-1051: pragovi kao na serveru, greška uz polje, fokus na prvo neispravno polje, busy i greška servera u formi.
// REQ-SW-1463: prvo količina i vojska, dodatni uslovi su sklopljeni, a desno je samo iznos i ono što je posebno traženo.
function ContractRequestForm({ offer, buyerStateId, armies, initialArmyId = '', timeline, isBusy, error = '', onSubmit, desk, buyerBudget }) {
  const formRef = useRef(null);
  const [target, setTarget] = useState({ armyId: initialArmyId });
  const [terms, setTerms] = useState(() => createEmptyTerms(1));
  const [showTerms, setShowTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  useInvalidFocus(formRef, attempt);
  const buyerArmies = armies.filter((army) => Number(army.stateId) === Number(buyerStateId));
  const hasArmies = buyerArmies.length > 0;
  const chosenArmy = buyerArmies.find((army) => String(army.id) === String(target.armyId));
  const summary = summarizeRequestTerms(terms, timeline);
  const quantity = Number(terms.quantity);
  const capacity = offer.maxOrderQuantity;
  const unitPrice = quantity <= Number(offer.freeStock) ? offer.stockPrice : offer.price;
  const estimate = Number.isInteger(quantity) && quantity >= 1 && unitPrice != null
    ? Number(unitPrice) * quantity : null;
  const exceedsCapacity = capacity != null && quantity > Number(capacity);
  const exceedsBudget = buyerBudget != null && estimate > Number(buyerBudget);

  const changeTerms = (next, key) => {
    setTerms(next);
    setErrors((previous) => withoutError(previous, key));
  };
  const changeTarget = (next) => {
    setTarget(next);
    setErrors((previous) => withoutError(previous, 'armyId'));
  };
  const handleSubmit = (event) => {
    event.preventDefault();
    if (isBusy) return;
    const found = validateContractRequest(terms, { armyId: chosenArmy?.id }, { hasArmies });
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // Neispravno polje mora biti vidljivo da bi primilo fokus.
      if (OPTIONAL_FIELDS.some((key) => found[key])) setShowTerms(true);
      setAttempt((count) => count + 1);
      return;
    }
    onSubmit({
      productId: offer.id, quantity, stateId: Number(buyerStateId), ...toTargetPayload({ armyId: chosenArmy.id }), desired: toDesiredTerms(terms)
    });
  };

  return (
    <form ref={formRef} className={desk ? 'procurement-form ks-market-request' : 'procurement-form'} noValidate onSubmit={handleSubmit}>
      <ProcurementDetailHead title={offer.name} meta={`${offer.companyName} · ${categoryLabel(offer.category)}`} facts={offerFacts(offer)}
        media={<ProductArt category={offer.category} productId={offer.id} />} />
      <div className="procurement-stack market-request-work">
        <div className="procurement-stack market-request-fields">
          <QuantityField value={terms.quantity} offer={offer} error={errors.quantity} onChange={(value) => changeTerms({ ...terms, quantity: value }, 'quantity')} />
          {exceedsCapacity ? <p className="ks-market-capacity">Iznad kapaciteta od {formatInteger(capacity)} kom. Kompanija može odbiti ili ponuditi manje.</p> : null}
          <ArmyTargetFields armies={armies} stateId={buyerStateId} value={target} onChange={changeTarget} error={errors.armyId} />
          <details className="procurement-optional" open={showTerms} onToggle={(event) => setShowTerms(event.currentTarget.open)}>
            <summary>Dodatni uslovi <span>{summary.length > 0 ? `zadato: ${summary.length}` : 'po ponudi kompanije'}</span></summary>
            <ContractTermsFields terms={terms} onChange={changeTerms} timeline={timeline} errors={errors} />
          </details>
        </div>
        <section className="procurement-estimate" aria-label="Orijentaciona vrijednost">
          <h4>Orijentaciona vrijednost</h4>
          <strong>{estimate != null ? formatMoney(estimate) : '—'}</strong>
          <dl>
            {estimate != null ? <div><dt>Cijena po komadu</dt><dd>{formatMoney(unitPrice)}</dd></div> : null}
            {buyerBudget != null ? <div className={exceedsBudget ? 'is-over' : undefined}><dt>Kasa za nabavku</dt><dd>{formatMoney(buyerBudget)}</dd></div> : null}
            {summary.map((row) => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
          </dl>
          <p className="ui-muted">Zahtjev te ne obavezuje. Tačnu cijenu, avans i rok vidiš u odgovoru.</p>
        </section>
      </div>
      {error ? <ErrorState compact title="Zahtjev nije poslat" message={error} /> : null}
      <div className="co-actions">
        <GameButton variant="primary" type="submit" busy={isBusy} busyLabel="Kompanija razmatra…">Zatraži ponudu</GameButton>
      </div>
    </form>
  );
}

export default ContractRequestForm;
