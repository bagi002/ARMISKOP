import { formatEur } from '../../utils/cityEconomyUi';
import { KIN_REQUEST_ACTIONS } from '../../utils/kinRequestUi';
import KinRequestAction from './KinRequestAction';
import KinRequestHistory from './KinRequestHistory';

// Zahtjevi državi koju je igračeva država stvorila (REQ-SW-912..914, REQ-SW-1364).
function KinStateRequests({ kin, record, busy, onRequest }) {
  const { request, history } = kin;
  return (
    <>
      {request ? (
        <>
          <p>
            Odlučuje prema odnosu, zavisnosti, trošku i dosadašnjim zahtjevima. Odbijanje kvari odnos.
            {` Civilne kase ${formatEur(request.civilBalance)} · skorih zahtjeva ${request.recentRequests || 0}.`}
          </p>
          <div className="kin-requests">
            {KIN_REQUEST_ACTIONS.map((action) => (
              <KinRequestAction key={action.kind} action={action} option={request} thirdStates={record.requests.thirdStates} busy={busy} onRequest={onRequest} />
            ))}
          </div>
        </>
      ) : <p>Zahtjeve možeš slati samo stvorenoj državi kojom upravlja njena vlada. Ovu vodi drugi igrač, pa dogovor ide kroz sporazume.</p>}
      <KinRequestHistory history={history} />
    </>
  );
}

export default KinStateRequests;
