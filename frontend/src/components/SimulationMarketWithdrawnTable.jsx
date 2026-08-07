import {
  formatMarketListedDate,
  formatMarketWithdrawnDate,
  resolveMarketWithdrawalReasonLabel
} from '../utils/simulationMarketHistoryUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function SimulationMarketWithdrawnTable({ weapons }) {
  return (
    <div className="market-table-wrap">
      <table className="market-table market-withdrawn-table">
        <thead>
          <tr>
            <th scope="col">Naziv</th>
            <th scope="col">Kategorija</th>
            <th scope="col">Prodati primerci</th>
            <th scope="col">Datum postavljanja</th>
            <th scope="col">Datum povlacenja</th>
            <th scope="col">Tip povlacenja</th>
          </tr>
        </thead>
        <tbody>
          {weapons.length === 0 ? (
            <tr>
              <td colSpan={6} className="muted-text">
                Trenutno nema povucenog naoruzanja.
              </td>
            </tr>
          ) : (
            weapons.map((weapon) => (
              <tr key={`withdrawn-market-weapon-${weapon.id}`}>
                <td>{weapon.name}</td>
                <td>{weapon.categoryLabel}</td>
                <td>{formatRoundedNumber(weapon.soldCopies ?? 0)}</td>
                <td>{formatMarketListedDate(weapon.listedYear, weapon.listedMonth)}</td>
                <td>{formatMarketWithdrawnDate(weapon.withdrawnYear, weapon.withdrawnMonth)}</td>
                <td>
                  <span className={`market-withdrawal-badge ${(weapon.withdrawalReason ?? 'unknown').toLowerCase()}`}>
                    {resolveMarketWithdrawalReasonLabel(weapon.withdrawalReason)}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationMarketWithdrawnTable;
