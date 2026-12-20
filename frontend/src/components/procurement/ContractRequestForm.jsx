import { useRef, useState } from 'react';
import useInvalidFocus from '../../hooks/useInvalidFocus';
import { createEmptyTerms, toDesiredTerms, toTargetPayload } from '../../utils/contractTermsUi';
import { MARKET_FORM_LIMITS, validateContractRequest, withoutError } from '../../utils/marketFormValidation';
import { summarizeRequestTerms } from '../../utils/negotiationChangeUi';
import { categoryLabel, formatInteger, formatLeadTime, formatMoney } from '../../utils/procurementUi';
import { ErrorState, GameButton } from '../ui';
import ArmyTargetFields from './ArmyTargetFields';
import ContractTermsFields from './ContractTermsFields';
import ProcurementDetailHead from './ProcurementDetailHead';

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
function ContractRequestForm({ offer, buyerStateId, armies, initialArmyId = '', timeline, isBusy, error = '', onSubmit, desk, buyerBudget }) {
  const formRef = useRef(null);
  const [target, setTarget] = useState({ armyId: initialArmyId });
  const [terms, setTerms] = useState(() => createEmptyTerms(1));
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  useInvalidFocus(formRef, attempt);
  const buyerArmies = armies.filter((army) => Number(army.stateId) === Number(buyerStateId));
  const hasArmies = buyerArmies.length > 0;
  const chosenArmy = buyerArmies.find((army) => String(army.id) === String(target.armyId));
  const armyName = chosenArmy?.name;
  const summary = summarizeRequestTerms(terms, armyName, timeline);
  const quantity = Number(terms.quantity);
  const capacity = offer.maxOrderQuantity;
  const unitPrice = quantity <= Number(offer.freeStock) ? offer.stockPrice : offer.price;
  const estimate = Number.isInteger(quantity) && quantity >= 1 && quantity <= MARKET_FORM_LIMITS.maxQuantity && unitPrice != null
    ? Number(unitPrice) * quantity : null;
  const exceedsCapacity = capacity != null && quantity > Number(capacity);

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
      setAttempt((count) => count + 1);
      return;
    }
    onSubmit({
      productId: offer.id, quantity, stateId: Number(buyerStateId), ...toTargetPayload({ armyId: chosenArmy.id }), desired: toDesiredTerms(terms)
    });
  };

  return (
    <form ref={formRef} className={desk ? 'procurement-form ks-market-request' : 'procurement-form'} noValidate onSubmit={handleSubmit}>
      <ProcurementDetailHead title={offer.name} meta={`${offer.companyName} · ${categoryLabel(offer.category)}`} facts={offerFacts(offer)} />
      <div className="procurement-stack market-request-work">
        <div className="procurement-stack market-request-fields">
          <ArmyTargetFields armies={armies} stateId={buyerStateId} value={target} onChange={changeTarget} error={errors.armyId} />
          <ContractTermsFields terms={terms} onChange={changeTerms} timeline={timeline} showQuantity errors={errors} />
        </div>
        <section className="procurement-change-summary" aria-label="Šta šalješ kompaniji">
          <h4>Šta šalješ kompaniji</h4>
          <dl className="procurement-variant-facts">
            {summary.map((row) => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
            {desk && estimate != null ? <div><dt>Orijentaciona vrijednost</dt><dd>{formatMoney(estimate)}</dd></div> : null}
            {desk && buyerBudget != null ? <div><dt>Kasa za nabavku</dt><dd>{formatMoney(buyerBudget)}</dd></div> : null}
          </dl>
          {desk && exceedsCapacity ? <p className="ks-market-capacity">Iznad kapaciteta od {formatInteger(capacity)} kom. Kompanija može odbiti upit ili ponuditi manje.</p> : null}
          <p className="ui-muted">Konačnu cijenu, avans i isporuku vidiš u odgovoru kompanije.</p>
        </section>
      </div>
      {error ? <ErrorState compact title="Zahtjev nije poslat" message={error} /> : null}
      <div className="co-actions">
        <GameButton variant="primary" type="submit" busy={isBusy} busyLabel="Kompanija razmatra…">Zatraži ponudu ugovora</GameButton>
      </div>
    </form>
  );
}

export default ContractRequestForm;
