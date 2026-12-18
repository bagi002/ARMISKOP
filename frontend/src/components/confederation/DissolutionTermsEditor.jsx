import { useState } from 'react';
import { GameButton } from '../ui';
import { ASSIGNMENTS, assignmentKey, describeAssignment } from './dissolutionTermsUi';

function MemberSelect({ members, value, onChange, label }) {
  return (
    <select aria-label={label} required value={value ?? ''} onChange={(event) => onChange(Number(event.target.value) || null)}>
      <option value="">Izaberi članicu</option>
      {members.map(({ stateId, name }) => <option key={stateId} value={stateId}>{name}</option>)}
    </select>
  );
}

function AssignmentEditor({ kind, items, members, rows, onChange }) {
  const [selected, setSelected] = useState('');
  const byKey = new Map(items.map((item) => [assignmentKey(item), item]));
  const available = kind === 'weapons' ? items : items.filter((item) => !rows.some((row) => assignmentKey(row) === assignmentKey(item)));
  const add = () => {
    const item = byKey.get(selected);
    if (!item) return;
    const row = { id: item.id, memberId: null };
    if (kind === 'obligations') row.kind = item.kind;
    if (kind === 'armies') row.name = item.name;
    if (kind === 'weapons') row.quantity = 1;
    onChange([...rows, row]);
    setSelected('');
  };
  const changeRow = (index, values) => onChange(rows.map((row, i) => i === index ? { ...row, ...values } : row));
  if (!items.length && !rows.length) return null;
  return (
    <details open={rows.length ? true : undefined}>
      <summary>{ASSIGNMENTS[kind]} ({rows.length})</summary>
      {rows.map((row, index) => {
        const item = byKey.get(assignmentKey(row));
        return (
          <div className="form-row" key={`${assignmentKey(row)}-${index}`}>
            <span>{item ? describeAssignment(kind, item) : `Stavka #${row.id} više nije dostupna`}</span>
            <MemberSelect members={members} value={row.memberId} onChange={(memberId) => changeRow(index, { memberId })} label="Primalac stavke" />
            {kind === 'armies' ? (
              <input aria-label="Novi naziv vojske" maxLength={100} value={row.name} onChange={(event) => changeRow(index, { name: event.target.value })} />
            ) : null}
            {kind === 'weapons' ? (
              <input aria-label="Količina oružja" type="number" min="1" max={item?.quantity} required value={row.quantity}
                onChange={(event) => changeRow(index, { quantity: Number(event.target.value) })} />
            ) : null}
            <GameButton size="small" variant="ghost" onClick={() => onChange(rows.filter((_, i) => i !== index))}>Ukloni stavku</GameButton>
          </div>
        );
      })}
      {available.length ? (
        <div className="form-row">
          <select aria-label={`Dodaj stavku u ${ASSIGNMENTS[kind]}`} value={selected} onChange={(event) => setSelected(event.target.value)}>
            <option value="">Izaberi stavku</option>
            {available.map((item) => <option key={assignmentKey(item)} value={assignmentKey(item)}>{describeAssignment(kind, item)}</option>)}
          </select>
          <GameButton size="small" disabled={!selected} onClick={add}>Dodaj</GameButton>
        </div>
      ) : null}
    </details>
  );
}

function TreasuryShares({ members, total, values, onChange }) {
  const val = (stateId) => values.find(({ memberId }) => memberId === stateId)?.percent ?? 0;
  const update = (memberId, percent) => onChange([...values.filter((row) => row.memberId !== memberId), { memberId, percent }]);
  return (
    <details open>
      <summary>Savezni trezor</summary>
      <p>Slobodni iznos {new Intl.NumberFormat('sr-Latn', { style: 'currency', currency: 'EUR' }).format(total)}. Ostatak ide pravnom nasljedniku.</p>
      {members.map(({ stateId, name }) => (
        <label className="form-row" key={stateId}>{name} (%)
          <input type="number" min="0" max="100" required value={val(stateId)} onChange={(event) => update(stateId, Number(event.target.value))} />
        </label>
      ))}
    </details>
  );
}

function DissolutionTermsEditor({ members, inventory, terms, note, onNoteChange, onChange, onSave, onCancel, busy }) {
  const update = (key, value) => onChange({ ...terms, [key]: value });
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSave(); }}>
      <fieldset disabled={busy}>
        <label className="form-row">Pravni nasljednik
          <MemberSelect members={members} value={terms.successorId} onChange={(value) => update('successorId', value)} label="Pravni nasljednik" />
        </label>
        <TreasuryShares members={members} total={inventory.treasury} values={terms.treasury} onChange={(value) => update('treasury', value)} />
        {Object.keys(ASSIGNMENTS).map((kind) => (
          <AssignmentEditor key={kind} kind={kind} items={inventory[kind]} members={members} rows={terms[kind]} onChange={(rows) => update(kind, rows)} />
        ))}
        <label className="form-row">Dodatne odredbe sporazuma
          <textarea maxLength={4000} rows={4} value={terms.clauses} onChange={(event) => update('clauses', event.target.value)} />
        </label>
        <label className="form-row">Obrazloženje ponude
          <textarea maxLength={1500} rows={3} value={note} onChange={(event) => onNoteChange(event.target.value)} />
        </label>
        <GameButton type="submit" variant="primary">Pošalji uslove na glasanje</GameButton>
        <GameButton variant="ghost" onClick={onCancel}>Odustani</GameButton>
      </fieldset>
    </form>
  );
}

export default DissolutionTermsEditor;
