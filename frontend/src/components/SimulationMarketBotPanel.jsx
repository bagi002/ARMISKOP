import { formatMarketListedDate } from '../utils/simulationMarketHistoryUi';

function SimulationMarketBotPanel({ marketBot, isUpdating, errorMessage, successMessage, onToggle }) {
  const isEnabled = Boolean(marketBot?.isEnabled);
  const hasRun =
    marketBot?.lastRunYear !== null &&
    marketBot?.lastRunYear !== undefined &&
    Number.isInteger(Number(marketBot.lastRunYear));
  const lastRunDate = hasRun
    ? formatMarketListedDate(marketBot.lastRunYear, marketBot.lastRunMonth)
    : 'Bot jos nije izvrsen';
  const hasRelease =
    marketBot?.lastReleaseYear !== null &&
    marketBot?.lastReleaseYear !== undefined &&
    Number.isInteger(Number(marketBot.lastReleaseYear));
  const lastReleaseDate = hasRelease
    ? formatMarketListedDate(marketBot.lastReleaseYear, marketBot.lastReleaseMonth)
    : 'Nema novih izdanja';

  return (
    <section className={`panel-card market-bot-card ${isEnabled ? 'enabled' : 'disabled'}`}>
      <div className="market-bot-heading">
        <div>
          <p className="market-bot-eyebrow">Automatsko upravljanje katalogom</p>
          <h2>AI market bot</h2>
          <p className="muted-text">
            {isEnabled
              ? 'Aktivan je i obradice market pri svakom sledecem potezu.'
              : 'Iskljucen je; market se nece automatski popunjavati i balansirati.'}
          </p>
        </div>

        <button
          type="button"
          className={`button ${isEnabled ? 'secondary' : 'primary'}`}
          aria-pressed={isEnabled}
          disabled={isUpdating}
          onClick={onToggle}
        >
          {isUpdating ? 'Cuvanje...' : isEnabled ? 'Iskljuci AI bota' : 'Ukljuci AI bota'}
        </button>
      </div>

      <div className="market-bot-metrics" aria-label="Status poslednjeg izvrsavanja AI market bota">
        <div>
          <span>Status</span>
          <strong>{isEnabled ? 'Ukljucen' : 'Iskljucen'}</strong>
        </div>
        <div>
          <span>Poslednje izvrsavanje</span>
          <strong>{lastRunDate}</strong>
        </div>
        <div>
          <span>Poslednje novo izdanje</span>
          <strong>{lastReleaseDate}</strong>
        </div>
        <div>
          <span>Poslednje dodato</span>
          <strong>{Number(marketBot?.lastAddedCount ?? 0)}</strong>
        </div>
        <div>
          <span>Poslednje povuceno</span>
          <strong>{Number(marketBot?.lastWithdrawnCount ?? 0)}</strong>
        </div>
        <div>
          <span>Nauceno od korisnika</span>
          <strong>{Number(marketBot?.learnedWeaponCount ?? 0)}</strong>
        </div>
      </div>

      <p className="market-bot-policy muted-text">
        Redovno izdanje se razmatra na svaka 3 meseca; naslednik iste porodice ili rucno dodatog modela
        najranije nakon 24 meseca. Bot trajno pamti korisnicke unose u okviru ove simulacije.
      </p>

      {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}
      {successMessage ? <p className="form-message success">{successMessage}</p> : null}
    </section>
  );
}

export default SimulationMarketBotPanel;
