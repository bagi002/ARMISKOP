import { useState } from 'react';
import { allocateContract } from '../api/simulationProcurementApi';
import useHoldingDistributionDraft from '../hooks/useHoldingDistributionDraft';
import { resolveUnitCategoryRoom } from '../utils/armyHoldingDistributionUi';
import { categoryLabel, formatInteger } from '../utils/procurementUi';
import ArmyGroupTargetOptions from './ArmyGroupTargetOptions';
import ArmyPurchaseDistribution from './ArmyPurchaseDistribution';
import { GameButton } from './ui';


// Raspored potpisanog ugovora u jedinicu ili holding (REQ-SW-205). Bez rasporeda predaja ide u Rezervu.
const DEFAULT_LEAD = 'Ugovor je potpisan. Podrazumijevano ide u Rezervu; odatle ga mozes rasporediti dalje.';

function resolveAllocationDefault(groups, defaultGroupId) {
  if (defaultGroupId != null && defaultGroupId !== '') return String(defaultGroupId);
  const reserve = (groups ?? []).find((group) => group.isDefault);
  return reserve ? String(reserve.id) : '';
}

function ArmyContractAllocation({
  simulationId, contract, groups, defaultGroupId, variant = 'inline', laterLabel = 'Rasporedi kasnije', onDone, onLater,
  submitAllocation = null, lead = DEFAULT_LEAD, referenceLabel = null
}) {
  const [groupId, setGroupId] = useState(() => resolveAllocationDefault(groups, defaultGroupId));
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const group = groups.find((entry) => Number(entry.id) === Number(groupId)) ?? null;
  const distribution = useHoldingDistributionDraft(
    groups, group?.type === 'holding' ? group.id : null, contract.quantity, contract.category, null, { capacityDefault: true }
  );
  const canConfirm = Boolean(group) && (group.type !== 'holding' || distribution.isValid) && !isBusy;
  const hint = !group ? 'Izaberi jedinicu ili holding.'
    : group.type === 'holding' && !distribution.isValid ? `Zbir raspodele mora biti ${formatInteger(contract.quantity)} kom.` : '';
  const unitRoom = group?.type === 'unit' ? resolveUnitCategoryRoom(group, contract.category) : Infinity;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setIsBusy(true);
    setError('');
    try {
      const payload = { groupId: Number(group.id), holdingDistribution: group.type === 'holding' ? distribution.payloadDistribution ?? undefined : undefined };
      const updated = submitAllocation ? await submitAllocation(payload) : await allocateContract(simulationId, contract.id, payload);
      onDone?.(updated);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className={`army-contract-allocation is-${variant}`} aria-label="Raspored naoruzanja">
      <div className="army-contract-allocation-body">
        <p className="army-contract-allocation-lead">{lead}</p>
        <dl className="army-contract-allocation-facts">
          <div><dt>Ugovor</dt><dd>{referenceLabel ?? `#${contract.id}`}</dd></div>
          <div><dt>Model</dt><dd>{contract.productName}</dd></div>
          <div><dt>Tip</dt><dd>{categoryLabel(contract.category)}</dd></div>
          <div><dt>Kolicina</dt><dd>{formatInteger(contract.quantity)} kom</dd></div>
        </dl>
        <label className="army-contract-allocation-target">
          <span>Odrediste</span>
          <select value={groupId} onChange={(event) => setGroupId(event.target.value)} disabled={isBusy}>
            <option value="">Izaberi jedinicu ili holding</option>
            <ArmyGroupTargetOptions groups={groups} />
          </select>
        </label>
        {unitRoom < contract.quantity ? (
          <p className="so-note">
            {unitRoom > 0
              ? `Jedinica po formacijskoj tablici ima mjesta za ${formatInteger(unitRoom)} kom; ostatak ide u Rezervu.`
              : `Jedinica po formacijskoj tablici nema mjesta za ${categoryLabel(contract.category)}; isporuka ide u Rezervu.`}
          </p>
        ) : null}
        <ArmyPurchaseDistribution group={group} distribution={distribution} quantity={contract.quantity} category={contract.category} />
        {error ? <p className="so-note is-error">{error}</p> : null}
      </div>
      <footer className="army-contract-allocation-actions">
        <small>{hint}</small>
        {onLater ? <GameButton variant="ghost" onClick={onLater} disabled={isBusy}>{laterLabel}</GameButton> : null}
        <GameButton onClick={handleConfirm} disabled={!canConfirm}>
          {isBusy ? 'Cuvanje...' : 'Potvrdi raspored'}
        </GameButton>
      </footer>
    </section>
  );
}

export default ArmyContractAllocation;
