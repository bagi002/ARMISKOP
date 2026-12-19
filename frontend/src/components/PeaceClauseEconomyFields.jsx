import { DurationSelect, NumberField, ParticipantSelect } from './PeaceClauseControls';

function ReparationFields({ draft, update, participants, isBusy }) {
  const perInstallment = Number(draft.totalAmount) > 0 && Number(draft.installmentCount) > 0
    ? (Number(draft.totalAmount) / Number(draft.installmentCount)).toLocaleString('sr-RS', { maximumFractionDigits: 2 })
    : null;
  return (
    <div className="peace-clause-fields four-columns">
      <ParticipantSelect label="Dužnik" value={draft.debtorParticipantId} participants={participants} onChange={(value) => update('debtorParticipantId', value)} isBusy={isBusy} />
      <ParticipantSelect label="Povjerilac" value={draft.creditorParticipantId} participants={participants} onChange={(value) => update('creditorParticipantId', value)} isBusy={isBusy} />
      <NumberField label="Ukupan iznos" suffix="EUR" min="0.01" step="0.01" value={draft.totalAmount} onChange={(value) => update('totalAmount', value)} isBusy={isBusy} />
      <NumberField label="Broj rata (potezi)" min="1" max="120" value={draft.installmentCount} onChange={(value) => update('installmentCount', value)} isBusy={isBusy}
        hint={perInstallment ? `Rata po potezu: ${perInstallment} EUR` : ''} />
    </div>
  );
}

function LumpSumFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields">
      <ParticipantSelect label="Platilac" value={draft.payerParticipantId} participants={participants} onChange={(value) => update('payerParticipantId', value)} isBusy={isBusy} />
      <ParticipantSelect label="Primalac" value={draft.payeeParticipantId} participants={participants} onChange={(value) => update('payeeParticipantId', value)} isBusy={isBusy} />
      <NumberField label="Iznos" suffix="EUR" min="0.01" step="0.01" value={draft.amount} onChange={(value) => update('amount', value)} isBusy={isBusy}
        hint="Plaća se odmah pri potpisivanju; platilac mora imati dovoljno budžeta." />
    </div>
  );
}

function TributeFields({ draft, update, participants, isBusy }) {
  return (
    <div className="peace-clause-fields four-columns">
      <ParticipantSelect label="Plaća danak" value={draft.debtorParticipantId} participants={participants} onChange={(value) => update('debtorParticipantId', value)} isBusy={isBusy} />
      <ParticipantSelect label="Prima danak" value={draft.creditorParticipantId} participants={participants} onChange={(value) => update('creditorParticipantId', value)} isBusy={isBusy} />
      <NumberField label="Procenat bruto prihoda" suffix="%" min="1" max="50" value={draft.percent} onChange={(value) => update('percent', value)} isBusy={isBusy}
        hint="Obračunava se svaki potez od prihoda platioca." />
      <DurationSelect value={draft.durationMonths} onChange={(value) => update('durationMonths', value)} isBusy={isBusy} />
    </div>
  );
}

export { LumpSumFields, ReparationFields, TributeFields };
