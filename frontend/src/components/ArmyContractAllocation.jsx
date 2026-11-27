import { useEffect, useRef, useState } from 'react';
import { allocateContract } from '../api/simulationProcurementApi';
import { categoryLabel, formatInteger } from '../utils/procurementUi';
import { ErrorState, GameButton } from './ui';

// Potpisani ugovor bez cilja ide u Rezervu automatski (REQ-SW-205) — bez pitanja gdje rasporediti.
function resolveReserveId(groups, defaultGroupId) {
  if (defaultGroupId != null && defaultGroupId !== '') return Number(defaultGroupId);
  const reserve = (groups ?? []).find((group) => group.isDefault);
  return reserve ? Number(reserve.id) : null;
}

function ArmyContractAllocation({
  simulationId, contract, groups, defaultGroupId, variant = 'inline',
  laterLabel = 'Zatvori', onDone, onLater, submitAllocation
}) {
  const [error, setError] = useState('');
  const [isBusy, setBusy] = useState(false);
  const started = useRef(false);
  const reserveId = resolveReserveId(groups, defaultGroupId);

  useEffect(() => {
    if (started.current || isBusy) return;
    if (!reserveId) {
      setError('Vojska nema grupu Rezerva.');
      return;
    }
    started.current = true;
    setBusy(true);
    const run = async () => {
      try {
        const payload = { groupId: reserveId };
        const updated = submitAllocation
          ? await submitAllocation(payload)
          : await allocateContract(simulationId, contract.id, payload);
        onDone?.(updated);
      } catch (allocateError) {
        setError(allocateError.message);
        setBusy(false);
      }
    };
    run();
  }, [contract.id, defaultGroupId, groups, isBusy, onDone, reserveId, simulationId, submitAllocation]);

  return (
    <section className={`army-contract-allocation is-${variant} is-auto-reserve`} aria-label="Raspored naoruzanja">
      <div className="army-contract-allocation-body">
        <p className="army-contract-allocation-lead">
          Oprema ide u <strong>Rezervu</strong>
          {contract.quantity != null ? ` (${formatInteger(contract.quantity)} kom · ${categoryLabel(contract.category)})` : ''}.
          Odatle je mozes rasporediti u jedinice.
        </p>
        {error ? <ErrorState title="Raspored nije uspio" message={error} /> : (
          <p className="ui-muted">{isBusy ? 'Smjestanje u Rezervu…' : 'Gotovo.'}</p>
        )}
      </div>
      {error ? (
        <footer className="army-contract-allocation-actions">
          <GameButton variant="ghost" disabled={isBusy} onClick={() => onLater?.()}>{laterLabel}</GameButton>
        </footer>
      ) : null}
    </section>
  );
}

export default ArmyContractAllocation;
