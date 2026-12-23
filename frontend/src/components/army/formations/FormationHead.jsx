import { formatRoundedNumber } from '../../../utils/displayNumber';
import KomandaSymbol from '../../komanda/KomandaSymbol';
import { GameButton, GameTabs } from '../../ui';

const LAYOUTS = Object.freeze([
  { key: 'tree', symbol: 'stablo', name: 'Stablo', note: 'ko kome pripada', hint: 'Cijela organizacija vojske: ko kome pripada' },
  { key: 'map', symbol: 'karta', name: 'Karta', note: 'ko je gdje', hint: 'Gdje je koja formacija i reorganizacija po teritoriji' },
  { key: 'list', symbol: 'spisak', name: 'Spisak', note: 'svi brojevi', hint: 'Iste jedinice u tabeli, sa gradom, udaljenosti i naoružanjem' }
].map(({ symbol, name, note, ...tab }) => ({
  ...tab, label: <><KomandaSymbol name={symbol} /><span><strong>{name}</strong><small>{note}</small></span></>
})));

// Kratko ime staje u prekidač, a puno čita čitač ekrana i nosi ga naslov lijevo.
const toBranchTab = ({ key, label, short }) => ({ key, hint: label, label: short === label ? label : <><span aria-hidden="true">{short}</span><span className="visually-hidden">{label}</span></> });

function describeScope({ all, far }) {
  const units = `${formatRoundedNumber(all)} jedinica`;
  return far ? <>{units} · <strong className="is-warn">{formatRoundedNumber(far)}</strong> daleko od formacije</> : units;
}

// Zaglavlje Rasporeda (REQ-SW-1417): prikaz su velike kartice sa simbolom, a vid vojske je prekidač uz naslov. Isto je u
// Stablu, Karti i Spisku; pretraga i filteri nisu ovdje, nego iznad spiska na koji se odnose.
function FormationHead({ formations, layout, onLayoutChange, onCreate, missingNode }) {
  const { branches, counts, view } = formations;
  const scope = branches.find(({ key }) => key === view.branch)?.label ?? 'Cijela vojska';
  return (
    <header className="ks-panel ks-formation-head">
      <div className="ks-formation-layouts"><GameTabs asFilter label="Prikaz rasporeda" tabs={LAYOUTS} activeKey={layout} onChange={onLayoutChange} /></div>
      <div className="ks-formation-scope">
        <h2>{scope}</h2>
        <p>{describeScope(counts)}</p>
      </div>
      {branches.length ? <div className="ks-formation-branch"><GameTabs asFilter label="Vid vojske" tabs={branches.map(toBranchTab)} activeKey={view.branch} onChange={view.setBranch} /></div> : null}
      <GameButton onClick={onCreate}>+ Nova grupa/jedinica</GameButton>
      {missingNode ? <p className="ks-formation-missing" role="status">Tražena jedinica više nije dostupna. Prikazana je cijela vojska.</p> : null}
    </header>
  );
}

export default FormationHead;
