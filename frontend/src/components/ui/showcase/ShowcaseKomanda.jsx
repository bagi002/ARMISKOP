import { useState } from 'react';
import { GameButton, GameModal, GameTabs, FormField, useConfirm } from '..';
import { Dossier, DossierSection, KomandaSymbol, ReadOnlyNote, Registry, StyleScope, WorkForm } from '../../komanda';
import { KOMANDA_SYMBOLS } from '../../../utils/komandaSymbols';

const STATES = [
  { key: 'ready', label: 'Popunjeno' }, { key: 'loading', label: 'Učitavanje' }, { key: 'empty', label: 'Prazno' },
  { key: 'nomatch', label: 'Bez rezultata' }, { key: 'error', label: 'Greška' }, { key: 'readonly', label: 'Samo čitanje' }
];
const ROWS = [
  { id: 1, name: 'Demokratska Republika Šumadija, Đerdap i Južno Pomoravlje', status: 'Čeka tebe', value: -84, color: '#4da3ff' },
  { id: 2, name: 'Republika Žuta Čaršija', status: 'Savez, Trgovina', value: 43, color: '#e2b73a' },
  { id: 3, name: 'Gornja Ćuprija', status: 'Bez sporazuma', value: 0, color: '#5c9a4a' }
];
const COLUMNS = [
  { key: 'name', label: 'Država', rowHeader: true, render: (row) => <span className="ks-name"><i className="ks-swatch" aria-hidden="true" style={{ '--ks-drzava': row.color }} />{row.name}</span> },
  { key: 'status', label: 'Stanje' },
  { key: 'value', label: 'Ocjena', numeric: true, render: (row) => (row.value < 0 ? <span className="ks-tone-bad">−{-row.value}</span> : row.value) }
];

function OfferForm({ state, onClose }) {
  const [turns, setTurns] = useState('3');
  const invalid = Number(turns) < 8;
  return (
    <WorkForm submitLabel="Pošalji ponudu" busyLabel="Slanje…" busy={state === 'loading'} onSubmit={onClose} onCancel={onClose}
      submitError={invalid && state !== 'readonly' ? 'Pakt traje najmanje 8 poteza.' : ''}
      error={state === 'error' ? 'Server nije odgovorio. Ponuda nije poslata.' : ''}
      readOnly={state === 'readonly' ? 'Ponude šalje samo vlasnik ove države.' : ''}>
      <FormField label="Vrsta sporazuma"><select defaultValue="pakt"><option value="pakt">Pakt o nenapadanju</option><option value="savez">Savez</option></select></FormField>
      <FormField label="Trajanje u potezima" help="Od 8 do 40 poteza." error={invalid ? 'Unesi najmanje 8.' : ''}>
        <input type="number" value={turns} onChange={(event) => setTurns(event.target.value)} />
      </FormField>
    </WorkForm>
  );
}

function ConfirmButton() {
  const confirm = useConfirm();
  return <GameButton variant="danger" size="small" onClick={() => confirm({ title: 'Raskini savez', message: 'Savez prestaje za 2 poteza.', confirmLabel: 'Najavi raskid', tone: 'red' })}>Najavi raskid</GameButton>;
}

// Pregled Komandnog stola: registar, dosije i obrazac u svim stanjima (REQ-SW-1284, samo dev).
function ShowcaseKomanda() {
  const [state, setState] = useState('ready');
  const [selectedId, setSelectedId] = useState(1);
  const [isOpen, setOpen] = useState(false);
  const row = ROWS.find((entry) => entry.id === selectedId);
  const pending = state === 'loading' || state === 'error';
  const retry = () => setState('ready');
  return (
    <StyleScope as="section" className="ui-showcase-komanda" aria-label="Komandni sto">
      <GameTabs asFilter tabs={STATES} activeKey={state} onChange={setState} label="Stanje Komandnog stola" />
      <div className="ks-split">
        <Registry title="Registar" columns={COLUMNS} rows={state === 'nomatch' ? [] : ROWS} selectedKey={selectedId} onSelect={(entry) => setSelectedId(entry.id)}
          hasData={!pending} isLoading={state === 'loading'} error={state === 'error' ? 'Server nije odgovorio.' : ''} onRetry={retry}
          isEmpty={state === 'empty'} empty={{ title: 'Nema drugih država', message: 'Pojaviće se kad postoje.' }} onReset={retry} />
        {pending || state === 'empty' || state === 'nomatch' ? (
          <Dossier isLoading={state === 'loading'} error={state === 'error' ? 'Server nije odgovorio.' : ''} onRetry={retry} />
        ) : (
          <Dossier title={row.name} subtitle="Prijateljski · reputacija 100" score={row.value} color={row.color}
            actions={state === 'readonly' ? <ReadOnlyNote>Ponude šalje samo vlasnik ove države.</ReadOnlyNote> : (
              <div className="ks-chips"><GameButton variant="primary" size="small" onClick={() => setOpen(true)}>Ponudi sporazum</GameButton><ConfirmButton /></div>
            )}>
            <DossierSection title="Simboli">
              <div className="ks-chips">{Object.keys(KOMANDA_SYMBOLS).map((key) => <span key={key} className="ks-name"><KomandaSymbol name={key} />{key}</span>)}</div>
            </DossierSection>
            <DossierSection title="Obrazac"><OfferForm state={state} onClose={() => setOpen(false)} /></DossierSection>
          </Dossier>
        )}
      </div>
      <GameModal isOpen={isOpen} title="Ponudi sporazum" onClose={() => setOpen(false)}><OfferForm state={state} onClose={() => setOpen(false)} /></GameModal>
    </StyleScope>
  );
}

export default ShowcaseKomanda;
