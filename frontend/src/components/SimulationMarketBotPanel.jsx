import { formatMarketListedDate } from '../utils/simulationMarketHistoryUi';

function SimulationMarketBotPanel({
  marketBot,
  isUpdating,
  isRefreshing,
  errorMessage,
  successMessage,
  onToggle,
  onRefresh
}) {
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

        <div className="market-bot-actions">
          <button
            type="button"
            className="button primary"
            disabled={!isEnabled || isUpdating || isRefreshing}
            title={isEnabled ? undefined : 'Ukljuci AI bota da bi rebalansirao ponudu.'}
            onClick={onRefresh}
          >
            {isRefreshing ? 'Rebalansiranje...' : 'Rebalansiraj i osvezi ponudu'}
          </button>
          <button
            type="button"
            className={`button ${isEnabled ? 'secondary' : 'primary'}`}
            aria-pressed={isEnabled}
            disabled={isUpdating || isRefreshing}
            onClick={onToggle}
          >
            {isUpdating ? 'Cuvanje...' : isEnabled ? 'Iskljuci AI bota' : 'Ukljuci AI bota'}
          </button>
        </div>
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
        Bot prvo uspostavlja dinamicku raznovrsnost balkanskih porodica dostupnih u in-game godini.
        Redovno izdanje se razmatra na svaka 3 meseca, a naslednik najranije nakon 24 meseca.
        Snaga kataloskih izdanja prati tehnolosku epohu verzije; rebalans ponovo izdaje aktivne
        porodice u najnovijoj dostupnoj verziji.
      </p>

      {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}
      {successMessage ? <p className="form-message success">{successMessage}</p> : null}
    </section>
  );
}

export default SimulationMarketBotPanel;
