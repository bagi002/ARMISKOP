import { formatEur, formatPercent, formatPopulation } from '../../utils/cityEconomyUi';
import { WorkForm } from '../komanda';
import { DataTable } from '../ui';
import KinControlChoice from './KinControlChoice';

const CITY_COLUMNS = [
  { key: 'name', label: 'Grad' },
  { key: 'kinPopulation', label: 'Sunarodnika', numeric: true, render: (city) => formatPopulation(city.kinPopulation) },
  { key: 'sharePercent', label: 'Udio', numeric: true, render: (city) => formatPercent(city.sharePercent) },
  { key: 'radius', label: 'Prstenovi', numeric: true }
];

// Finansiran ustanak u izabranoj državi (REQ-SW-649, REQ-SW-702, REQ-SW-707, REQ-SW-1364).
function KinStateUprising({ stateName, kin, record, form, busy, onLaunch }) {
  const { target } = kin;
  if (!target) {
    return (
      <p>
        {stateName} nema grad sa dovoljno tvoje nacije za ustanak. Potrebno je više od {formatPercent(record.majorityPercent)} u gradu,
        a Red i mir te države podiže prag. Udio se podiže kroz Rast nacije.
      </p>
    );
  }
  const problem = target.cost > record.budgets.foreign ? `Nedovoljno u kasi Spoljne obaveze (${formatEur(record.budgets.foreign)}).`
    : !target.movementName && !form.name.trim() ? 'Unesi naziv vlade.' : null;
  return (
    <>
      <p>
        Prag u ovoj državi je {formatPercent(target.thresholdPercent)}. Više sunarodnika u gradu daje veću teritoriju ustanka.
        Rat vodi {target.movementName ?? 'nova vlada u egzilu'}, ne tvoja država; postojeća vlada može odbiti ako je slaba i u lošim odnosima sa tobom.
      </p>
      <DataTable label="Gradovi koji ustaju" columns={CITY_COLUMNS} rows={target.cities} />
      <WorkForm busy={busy} readOnly={record.uprisingBlocker} submitError={problem} submitVariant="danger"
        submitLabel={`Finansiraj ustanak (${formatEur(target.cost)})`} onSubmit={() => onLaunch(target)}>
        {target.movementName ? null : (
          <>
            <label className="kin-field"><span>Naziv nove vlade</span>
              <input type="text" maxLength={80} value={form.name} onChange={(event) => form.setName(event.target.value)} />
            </label>
            <KinControlChoice value={form.control} onChange={form.setControl} disabled={busy} canSwitch={record.sponsorHasPlayer} />
          </>
        )}
      </WorkForm>
    </>
  );
}

export default KinStateUprising;
