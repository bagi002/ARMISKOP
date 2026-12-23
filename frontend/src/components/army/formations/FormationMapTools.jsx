// Alatke na samoj karti (REQ-SW-1417), u izgledu komandi glavne mape: kadar na cijelu vojsku ili na izbor i natpisi gradova.
// Mala karta uz Spisak nema svoj kadar, pa nosi samo gradove.
function FormationMapTools({ hasSelection, wantsCities, needsCities, onCenter = null, onCitiesChange }) {
  return (
    <div className="ks-formation-map-tools" role="group" aria-label="Alatke karte">
      {onCenter ? (
        <>
          <button type="button" className="ks-map-command" title="Pokaži cijelu vojsku na karti" onClick={() => onCenter('army')}>Cijela vojska</button>
          <button type="button" className="ks-map-command" disabled={!hasSelection} title={hasSelection ? 'Približi kartu izabranim jedinicama' : 'Izaberi jedinicu ili formaciju'} onClick={() => onCenter('selection')}>Izbor</button>
        </>
      ) : null}
      <button type="button" className="ks-map-command" aria-pressed={wantsCities || needsCities} disabled={needsCities} title={needsCities ? 'Gradovi su prikazani dok biraš cilj naređenja' : 'Prikaži natpise gradova'} onClick={() => onCitiesChange(!wantsCities)}>Gradovi</button>
    </div>
  );
}

export default FormationMapTools;
