import useOwnedRecord from '../../hooks/useOwnedRecord';
import { screenRecords } from '../../utils/screenRecords';
import { CRITERIA_FIELDS, buildLimitRows, describeDemand, formatLimit } from '../../utils/tenderLimitsUi';
import { DataTable, FormField } from '../ui';

const LIMIT_COLUMNS = [
  { key: 'label', label: 'Po komadu', rowHeader: true, longText: true, render: (row) => <>{row.label}{row.note ? <small>{row.note}</small> : null}</> },
  ...CRITERIA_FIELDS.map((field) => ({ key: field.stat, label: field.label, numeric: true, render: (row) => formatLimit(row.values[field.stat]) }))
];

// Uslovi modela na tenderu (REQ-SW-296, REQ-SW-1487): iznad polja uvijek stoji šta je najviše moguće, dokle je
// izrada bez doplate, šta kompanije sada mogu razviti i šta je najjače na tržištu. Prva dva reda ne čekaju server.
function TenderCriteria({ simulationId, form, errors, onChange }) {
  const { data } = useOwnedRecord(screenRecords.tenderLimits(simulationId));
  const limits = data?.[form.category];
  const rows = buildLimitRows(form.category, limits);
  const demand = describeDemand(form, limits);

  return (
    <fieldset className="ks-tender-criteria">
      <legend>Najmanje što model mora imati</legend>
      <DataTable className="ks-tender-limits" label="Granice snage za izabranu kategoriju" columns={LIMIT_COLUMNS} rows={rows} rowKey="key"
        rowClassName={(row) => `is-${row.key}`} />
      <div className="ks-tender-minimums">
        {CRITERIA_FIELDS.map((field) => (
          <FormField key={field.key} label={`Min. ${field.label.toLowerCase()}`} help={`Opciono, najviše ${formatLimit(rows[0]?.values[field.stat])}.`} error={errors[field.key]}>
            <input type="number" min="0" step="any" inputMode="decimal" value={form[field.key]} onChange={onChange(field.key)} />
          </FormField>
        ))}
      </div>
      <p className={`ks-tender-demand${demand ? ` is-${demand.tone}` : ''}`} role="status">{demand?.text ?? ''}</p>
    </fieldset>
  );
}

export default TenderCriteria;
