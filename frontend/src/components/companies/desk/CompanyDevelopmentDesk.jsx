import { projectTypeLabel } from '../../../utils/companyUi';
import { categoryLabel, formatTurn } from '../../../utils/procurementUi';
import { DossierSection } from '../../komanda';
import { DataTable } from '../../ui';

function describeModel(project) {
  return [project.modelName ?? 'Naziv još nije određen', project.roleLabel].filter(Boolean).join(' · ');
}

function buildDevelopmentColumns(timeline) {
  return [
    { key: 'modelName', label: 'Model', longText: true, render: describeModel },
    { key: 'category', label: 'Kategorija', render: (project) => categoryLabel(project.category) },
    { key: 'projectType', label: 'Projekat', render: projectTypeLabel },
    { key: 'generation', label: 'Generacija', render: (project) => `${project.generation}.` },
    { key: 'readyTurn', label: 'Gotovo', render: (project) => formatTurn(project.readyTurn, timeline) }
  ];
}

// Sta firma trenutno razvija i kada izlazi (REQ-SW-1496).
function CompanyDevelopmentDesk({ projects, timeline }) {
  const active = (projects ?? []).filter((project) => project.status === 'active').sort((left, right) => left.readyTurn - right.readyTurn);
  return (
    <DossierSection title="U razvoju">
      <DataTable columns={buildDevelopmentColumns(timeline)} rows={active} label="Modeli u razvoju"
        emptyTitle="Nema modela u razvoju" emptyMessage="Kompanija trenutno ne radi na novom modelu." />
    </DossierSection>
  );
}

export default CompanyDevelopmentDesk;
