import { useEffect, useState } from 'react';
import { fetchIndependencePreview } from '../../api/simulationIndependenceApi';
import { describeExitCarries, describeExitLosses } from '../../utils/independencePreviewUi';
import { DataTable, LoadingState } from '../ui';

const COLUMNS = [
  { key: 'label', label: 'Grana', rowHeader: true },
  { key: 'level', label: 'Nivo', numeric: true },
  { key: 'researchers', label: 'Istraživača ostaje', numeric: true },
  { key: 'neededResearchers', label: 'Treba da se nivo čuva', numeric: true }
];

function Lines({ title, lines }) {
  return (
    <section className="independence-preview-lines">
      <h4>{title}</h4>
      <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
    </section>
  );
}

// Šta članica nosi i šta gubi pri izlasku (REQ-SW-1687), prije potvrde.
function IndependencePreview({ simulationId, stateId }) {
  const [result, setResult] = useState({ preview: null, error: '' });

  useEffect(() => {
    let active = true;
    setResult({ preview: null, error: '' });
    fetchIndependencePreview(simulationId, stateId)
      .then((preview) => { if (active) setResult({ preview, error: '' }); })
      .catch((error) => { if (active) setResult({ preview: null, error: error.message }); });
    return () => { active = false; };
  }, [simulationId, stateId]);

  if (result.error) return <p className="so-note is-error" role="alert">{result.error}</p>;
  if (!result.preview) return <LoadingState message="Računam šta članica nosi..." />;
  const { preview } = result;

  return (
    <div className="independence-preview">
      <h4>Tehnologija</h4>
      <p className="muted-text">
        {preview.stateName} i {preview.confederationName} zadržavaju isti nivo svake grane. Znanje zastarijeva 1 % po potezu,
        pa ga poslije izlaska svako čuva samo svojim istraživačima (broj je za istraživače nivoa 6 u struci).
      </p>
      <DataTable label="Grane poslije izlaska" columns={COLUMNS} rows={preview.branches} rowKey="key" />
      <Lines title="Nosi" lines={describeExitCarries(preview)} />
      <Lines title="Gubi" lines={describeExitLosses(preview)} />
    </div>
  );
}

export default IndependencePreview;
