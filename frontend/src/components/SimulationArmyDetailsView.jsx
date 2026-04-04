import { Link } from 'react-router-dom';
import { armyCategoryLabels, createArmyWeaponStackDraft } from '../utils/simulationArmyDetailsUi';
import ArmyGroupEditorModal from './ArmyGroupEditorModal';
import ArmyWeaponModernizeModal from './ArmyWeaponModernizeModal';
import ArmyStructureTable from './ArmyStructureTable';
import ArmyWeaponRetireModal from './ArmyWeaponRetireModal';
import ArmyWeaponStackModal from './ArmyWeaponStackModal';
import ArmyWeaponStacksTable from './ArmyWeaponStacksTable';
import ArmyWeaponTransferModal from './ArmyWeaponTransferModal';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';

function SimulationArmyDetailsView({
  army,
  simulation,
  simulationId,
  actionError,
  groupNameById,
  parentGroupOptions,
  groupModal,
  isWeaponModalOpen,
  transferStack,
  modernizeStack,
  retireStack,
  modalError,
  isSaving,
  onOpenCreateGroup,
  onOpenAddWeapon,
  onOpenEditGroup,
  onOpenCreateChild,
  onDeleteGroup,
  onOpenTransfer,
  onOpenModernize,
  onOpenRetire,
  onCloseModals,
  onGroupSubmit,
  onAddWeaponSubmit,
  onTransferSubmit,
  onModernizeSubmit,
  onRetireSubmit
}) {
  const groupCount = Number(army?.groups?.length ?? 0);
  const defaultGroupName = groupNameById.get(army.defaultGroupId) ?? 'Rezerva';

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="armies" />

      <div className="simulation-main-content">
        <PageHero
          title={`${army.name} - Komandni centar`}
          description={`Pripadnost: ${army.stateName}. Upravljaj strukturom grana/jedinica, kupovinom i preraspodelom naoruzanja.`}
          actions={
            <>
              <button type="button" className="button primary" onClick={onOpenCreateGroup}>
                Nova grupa/jedinica
              </button>
              <button type="button" className="button secondary" onClick={onOpenAddWeapon}>
                Kupi naoruzanje
              </button>
              <Link to={`/simulations/${simulationId}/armies`} className="button ghost">
                Nazad na vojske
              </Link>
              <div className="army-future-transfer-slot" role="note" aria-live="polite">
                <span>Prebacivanje izmedju vojski</span>
                <button type="button" className="button ghost" disabled title="U pripremi za REQ-014">
                  Prebaci u drugu vojsku (Uskoro)
                </button>
              </div>
            </>
          }
        />

        <section className="panel-card army-details-card army-summary-panel">
          <div className="army-summary-shell">
            <div className="army-summary-main">
              <div className="army-summary-header">
                <h2>Komandni sazetak</h2>
                <p className="muted-text">Brzi pregled snage i organizacije vojske sa fokusom na raspored po kategorijama.</p>
              </div>

              <div className="army-summary-kpis">
                <article className="army-summary-kpi strong">
                  <span>Poeni vojske</span>
                  <strong>{Math.round(army.points ?? 0).toLocaleString('sr-RS')}</strong>
                </article>
                <article className="army-summary-kpi strong">
                  <span>Ukupno naoruzanja</span>
                  <strong>{(army.totalWeaponCount ?? 0).toLocaleString('sr-RS')}</strong>
                </article>
                <article className="army-summary-kpi">
                  <span>Broj grupa/jedinica</span>
                  <strong>{groupCount.toLocaleString('sr-RS')}</strong>
                </article>
                <article className="army-summary-kpi">
                  <span>Default grupa</span>
                  <strong>{defaultGroupName}</strong>
                </article>
              </div>
            </div>

            <div className="army-summary-categories">
              {armyCategoryLabels.map((category) => (
                <article key={category.key} className="army-summary-category-row">
                  <span>{category.label}</span>
                  <strong>{(army[category.key] ?? 0).toLocaleString('sr-RS')}</strong>
                </article>
              ))}
            </div>
          </div>

          {actionError ? <p className="form-message error">{actionError}</p> : null}
        </section>

        <section className="panel-card army-details-card">
          <h2>Struktura vojske (stablo)</h2>
          <p className="muted-text">
            Holding grupe mogu sadrzati podgrupe i jedinice. Svaka grupa/jedinica moze promeniti nadredjenu holding grupu.
          </p>
          <ArmyStructureTable
            groups={army.groups}
            onEdit={onOpenEditGroup}
            onCreateChild={onOpenCreateChild}
            onDelete={onDeleteGroup}
          />
        </section>

        <section className="panel-card army-details-card">
          <h2>Naoruzanje po strukturi</h2>
          <p className="muted-text">Tabela prati stablo vojske. Klik na red otvara ili zatvara detalje konkretnog naoruzanja.</p>
          <ArmyWeaponStacksTable
            groups={army.groups}
            stacks={army.weaponStacks}
            groupNameById={groupNameById}
            onTransfer={onOpenTransfer}
            onModernize={onOpenModernize}
            onRetire={onOpenRetire}
          />
        </section>
      </div>

      <ArmyGroupEditorModal
        isOpen={groupModal.isOpen}
        mode={groupModal.mode}
        initialDraft={groupModal.initialDraft}
        parentGroupOptions={parentGroupOptions}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onGroupSubmit}
      />

      <ArmyWeaponStackModal
        isOpen={isWeaponModalOpen}
        initialDraft={createArmyWeaponStackDraft(simulation, army.defaultGroupId)}
        simulation={simulation}
        army={army}
        groups={army.groups}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onAddWeaponSubmit}
      />

      <ArmyWeaponTransferModal
        isOpen={Boolean(transferStack)}
        stack={transferStack}
        groups={army.groups}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onTransferSubmit}
      />

      <ArmyWeaponModernizeModal
        isOpen={Boolean(modernizeStack)}
        stack={modernizeStack}
        simulation={simulation}
        army={army}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onModernizeSubmit}
      />

      <ArmyWeaponRetireModal
        isOpen={Boolean(retireStack)}
        stack={retireStack}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onRetireSubmit}
      />
    </div>
  );
}

export default SimulationArmyDetailsView;
