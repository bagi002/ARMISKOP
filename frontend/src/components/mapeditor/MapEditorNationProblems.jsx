// Pravilo kataloga i prepreke koje korak Nacionalnosti otklanja (REQ-SW-644).
function MapEditorNationProblems({ draft }) {
  return (
    <>
      <p className="muted-text">
        Katalog se slika u partiju i tokom igre se ne širi. Svaka država, i konfederacija, ima jednu titularnu
        nacionalnost; bez toga mapa može da se sačuva, ali partija ne može početi.
      </p>
      {draft.startProblem ? <p className="form-message error" role="status">{draft.startProblem}</p> : null}
      {draft.nationalityProblem ? <p className="form-message error" role="alert">{draft.nationalityProblem}</p> : null}
    </>
  );
}

export default MapEditorNationProblems;
