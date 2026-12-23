// Alatke na samoj karti (REQ-SW-1417), u izgledu komandi glavne mape: kadar na cijelu vojsku ili na izbor, sve jedinice i
// natpisi gradova. Karta inače pokazuje samo teritorije i jedinice izabrane formacije (REQ-SW-1432).
// Mala karta uz Spisak nema svoj kadar.
function FormationMapTools({ hasSelection, wantsCities, needsCities, wantsUnits, needsUnits, onCenter = null, onCitiesChange, onUnitsChange }) {
  return (
    <div className="ks-formation-map-tools" role="group" aria-label="Alatke karte">
      {onCenter ? (
        <>
          <button type="button" className="ks-map-command" title="Pokaži cijelu vojsku na karti" onClick={() => onCenter('army')}>Cijela vojska</button>
          <button type="button" className="ks-map-command" disabled={!hasSelection} title={hasSelection ? 'Približi kartu izabranim jedinicama' : 'Izaberi jedinicu ili formaciju'} onClick={() => onCenter('selection')}>Izbor</button>
        </>
      ) : null}
      <button type="button" className="ks-map-command" aria-pressed={wantsUnits || needsUnits} disabled={needsUnits} title={needsUnits ? 'Sve jedinice su prikazane dok biraš cilj naređenja' : wantsUnits ? 'Pokaži samo teritorije i jedinice izabrane formacije' : 'Pokaži sve jedinice na karti'} onClick={() => onUnitsChange(!wantsUnits)}>Jedinice</button>
      <button type="button" className="ks-map-command" aria-pressed={wantsCities || needsCities} disabled={needsCities} title={needsCities ? 'Gradovi su prikazani dok biraš cilj naređenja' : 'Prikaži natpise gradova'} onClick={() => onCitiesChange(!wantsCities)}>Gradovi</button>
    </div>
  );
}

export default FormationMapTools;
