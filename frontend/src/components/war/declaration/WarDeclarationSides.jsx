import { FormField } from '../../ui';

const label = (option) => `${option.name}${option.participantType === 'confederation' || option.isConfederation ? ' (konfederacija)' : ''}`;

// Jedna strana: izabrani učesnici kao oznake i spisak za još jednog. Prvi izbor protivnika je jedino obavezno polje.
function SidePicker({ title, addLabel, options, selectedIds, blockedIds, minimum, isBusy, autoFocus, onChange }) {
  const taken = new Set([...selectedIds, ...blockedIds]);
  const free = options.filter((option) => !taken.has(option.id));
  const selected = selectedIds.map((id) => options.find((option) => option.id === id)).filter(Boolean);
  return (
    <div className="ks-war-pick">
      <FormField label={selected.length ? addLabel : title}>
        <select value="" autoFocus={autoFocus} disabled={isBusy || !free.length} onChange={(event) => onChange([...selectedIds, Number(event.target.value)])}>
          <option value="" disabled>{free.length ? 'Izaberi državu' : 'Nema više država'}</option>
          {free.map((option) => <option key={option.id} value={option.id}>{label(option)}</option>)}
        </select>
      </FormField>
      {selected.length ? (
        <ul className="ks-war-picked" aria-label={title}>
          {selected.map((option) => (
            <li key={option.id}>
              {label(option)}
              {selected.length > minimum ? (
                <button type="button" disabled={isBusy} aria-label={`Ukloni: ${option.name}`} onClick={() => onChange(selectedIds.filter((id) => id !== option.id))}>×</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function WarDeclarationSides({ ownOptions, options, ownIds, opponentIds, isBusy, onOwnChange, onOpponentChange }) {
  return (
    <div className="ks-war-picks">
      <SidePicker title="Protivnik" addLabel="Dodaj protivnika" options={options} selectedIds={opponentIds} blockedIds={ownIds} minimum={0}
        isBusy={isBusy} autoFocus={!opponentIds.length} onChange={onOpponentChange} />
      {ownOptions.length > 1 ? (
        <SidePicker title="Naša strana" addLabel="Dodaj našu državu" options={ownOptions} selectedIds={ownIds} blockedIds={opponentIds} minimum={1}
          isBusy={isBusy} onChange={onOwnChange} />
      ) : null}
    </div>
  );
}

export default WarDeclarationSides;
