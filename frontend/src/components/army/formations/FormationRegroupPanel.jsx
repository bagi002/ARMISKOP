import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton, GameTabs } from '../../ui';

function describeNoProposal({ levels, widest }, hasMap) {
  if (!hasMap) return 'Prijedlog traži kartu partije.';
  if (!levels.length) return 'Za poređenje su potrebne bar dvije formacije sa jedinicama na karti.';
  return `Svaka jedinica je već u najbližoj odgovarajućoj formaciji.${widest?.range ? ` Najviše je razvučena ${widest.name}: ${formatKm(widest.range)}.` : ''}`;
}

// Raspon svih formacija nivoa; kod izmijenjenih stoji i vrijednost poslije prihvaćenih prelazaka.
function FormationSpread({ rows, onSelect }) {
  return (
    <div className="ks-formation-spread">
      <table className="ks-formation-supply">
        <thead><tr><th scope="col">Formacija</th><th scope="col">Podređenih</th><th scope="col" title="Udaljenost između dvije najudaljenije jedinice">Raspon</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row"><button type="button" className="ks-formation-pick" onClick={() => onSelect(row.id)}>{row.name}</button></th>
              <td>{row.isTouched ? `${row.sizeBefore} → ${row.sizeAfter}` : row.sizeBefore}</td>
              <td>{row.isTouched ? `${formatKm(row.rangeBefore)} → ${formatKm(row.rangeAfter)}` : formatKm(row.rangeBefore)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Prostorna provjera (REQ-SW-1362): koje jedinice stoje bliže drugoj formaciji, šta se dobija i jedna primjena za sve prihvaćeno.
// Jedinice ostaju gdje jesu; mijenja se samo pripadnost.
function FormationRegroupPanel({ formations, isSaving, onBatch }) {
  const { mapState, positions, proposal, selection } = formations;
  const { acceptedIds, formations: overview, levels, levelKey, moves, setLevel, toggle } = proposal;
  const accepted = moves.filter((move) => acceptedIds.has(move.memberId));
  const apply = () => onBatch({ action: 'move', moves: accepted.map((move) => ({ groupId: move.memberId, parentGroupId: move.toId })) });
  if (mapState.status === 'loading') return null;
  return (
    <section className="ks-panel ks-formation-selection ks-formation-regroup" aria-label="Prostorna provjera">
      <header>
        <h2>Prostorna provjera</h2>
        {levels.length > 1 ? <GameTabs asFilter label="Nivo provjere" tabs={levels} activeKey={levelKey} onChange={setLevel} /> : null}
        <p className="ui-muted">Izaberi jedinicu u spisku ili na karti za radnje nad njom.</p>
      </header>
      <p>{moves.length
        ? 'Ove jedinice stoje bliže drugoj formaciji. Prelaze samo u njen sastav i ostaju u svom gradu; na karti ih pokazuje strelica.'
        : describeNoProposal(proposal, Boolean(positions))}</p>
      <div className={`ks-formation-columns ${moves.length ? 'is-regroup' : 'is-overview'}`}>
        {moves.length ? (
          <section>
            <ul className="ks-formation-moves" aria-label="Predloženi prelasci">
              {moves.map((move) => (
                <li key={move.memberId}>
                  <label className="ks-formation-check">
                    <input type="checkbox" checked={acceptedIds.has(move.memberId)} onChange={() => toggle(move.memberId)} />
                    <strong>{move.name}</strong>
                  </label>
                  <span>{move.fromName} → {move.toName}</span>
                  <span>do formacije {formatKm(move.kmBefore)} → {formatKm(move.kmAfter)}</span>
                  <GameButton size="small" variant="ghost" onClick={() => selection.replace([move.memberId])} aria-label={`Izaberi: ${move.name}`}>Izaberi</GameButton>
                </li>
              ))}
            </ul>
            <GameButton variant="primary" disabled={isSaving || accepted.length === 0} onClick={apply}>Primijeni prijedlog ({formatRoundedNumber(accepted.length)})</GameButton>
            <small className="ui-muted">Jedinice sa automatskim nazivom dobijaju broj u novoj formaciji. General sa uključenom reorganizacijom može sastav kasnije ponovo mijenjati.</small>
          </section>
        ) : null}
        {overview.length ? <FormationSpread rows={overview} onSelect={(id) => selection.replace([id])} /> : null}
      </div>
    </section>
  );
}

export default FormationRegroupPanel;
