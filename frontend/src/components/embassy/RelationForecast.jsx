import { describeForecast, formatEffect } from '../../utils/embassyUi';

// "Zasto se odnos mijenja" (REQ-SW-654).
function RelationForecast({ forecast }) {
  if (!forecast) return null;
  const parts = describeForecast(forecast);
  const tone = forecast.change > 0.004 ? 'is-up' : forecast.change < -0.004 ? 'is-down' : '';
  return (
    <p className={`relation-forecast ${tone}`}>
      <strong>Sljedeci potez {formatEffect(forecast.change)}</strong>
      {parts.map((part) => <span key={part.key}>{part.label} {part.text}</span>)}
    </p>
  );
}

export default RelationForecast;
