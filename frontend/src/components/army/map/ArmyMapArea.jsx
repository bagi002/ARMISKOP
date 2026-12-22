import { GameButton } from '../../ui';

function describeStatus({ total, inside, coming }) {
  const onPlace = inside === total ? `Svih ${total} jedinica je u zadatom prostoru.` : `U zadatom prostoru: ${inside} od ${total} jedinica.`;
  return coming ? `${onPlace} Na putu u njega: ${coming}.` : onPlace;
}

// Prostor izabrane formacije (REQ-SW-1377): zadavanje, stanje i povratak jedinica na mjesto.
function ArmyMapArea({ area, isSaving }) {
  const { draw, isDrawing, cancel, message, redeploy, remove, saved, status } = area;
  return (
    <section aria-label="Prostor formacije" className="ks-army-map-area">
      <header>
        <h3>Prostor</h3>
        {isDrawing ? <GameButton size="small" variant="ghost" onClick={cancel}>Odustani</GameButton> : null}
      </header>
      {isDrawing ? <p>Zaokruži prostor na karti.</p> : (
        <>
          <p>{saved ? describeStatus(status) : 'Zaokruži na karti prostor koji formacija treba da drži, a jedinice se same rasporede po njemu.'}</p>
          <div className="ks-formation-actions">
            {saved ? <GameButton size="small" disabled={isSaving} title="Vidi ko nije na svom mjestu i vrati ga" onClick={redeploy}>Rasporedi ponovo</GameButton> : null}
            <GameButton size="small" disabled={isSaving} onClick={draw}>{saved ? 'Promijeni prostor' : 'Zadaj prostor'}</GameButton>
            {saved ? <GameButton size="small" variant="ghost" disabled={isSaving} title="Jedinice ostaju gdje jesu" onClick={remove}>Ukloni prostor</GameButton> : null}
          </div>
        </>
      )}
      {message ? <p className="is-warn" role="status">{message}</p> : null}
    </section>
  );
}

export default ArmyMapArea;
