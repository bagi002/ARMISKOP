import { formatMultiplier } from '../../utils/cityEconomyUi';
import { buildPopulationFlow } from '../../utils/cityPageUi';
import { GamePanel } from '../ui';

// Kretanje u prethodnom potezu i privlačnost za nove stanovnike (REQ-SW-1583).
function CityFlowCard({ city, footnote }) {
  const flow = buildPopulationFlow(city);
  const attraction = Number(city.infrastructureAttraction ?? 0) * Number(city.employmentAttraction ?? 0);
  return (
    <GamePanel className="city-panel city-flow-card" title="Kretanje u prethodnom potezu">
      <div className="city-flow">
        <dl>
          {flow.items.map((item) => (
            <div key={item.key}>
              <dt>{item.label}</dt>
              <dd className={item.tone}>{item.text}</dd>
            </div>
          ))}
          <div className="total">
            <dt>Ukupno</dt>
            <dd className={flow.total.tone}>{flow.total.text}</dd>
          </div>
        </dl>
      </div>
      <div className="city-attraction" title="Udio novorođenih stanovnika svijeta koji dolazi u grad zavisi od ovog množioca">
        <span className="ui-muted">Privlačnost za nove stanovnike</span>
        <strong className={city.employmentAttraction >= 0.8 ? 'positive' : ''}>{formatMultiplier(attraction)}</strong>
        <small className="ui-muted">
          infrastruktura {formatMultiplier(city.infrastructureAttraction)} × zaposlenost {formatMultiplier(city.employmentAttraction)}
        </small>
      </div>
      <p className="ui-muted nationality-footnote">{footnote}</p>
    </GamePanel>
  );
}

export default CityFlowCard;
