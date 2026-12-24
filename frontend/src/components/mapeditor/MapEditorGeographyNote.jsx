// Uz ručnu geografiju (REQ-SW-594) površina dolazi iz ćelija, a ne iz polja u koraku Države.
function MapEditorGeographyNote({ draft }) {
  if (!draft.geography) return null;
  return (
    <p className="geo-note" role="note">
      Mapa ima ručnu geografiju: površina svake države je broj njenih ćelija i mijenja se četkom u koraku Raspored
      (polje površine ovdje se ne koristi). Nova država nema ćelija dok joj ih ne dodijeliš; obrisana država ostavlja more.
    </p>
  );
}

export default MapEditorGeographyNote;
