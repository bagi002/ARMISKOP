import { useState } from 'react';
import { addCompanyProduct } from '../../api/simulationCompaniesApi';
import useCompanyEditor from '../../hooks/useCompanyEditor';
import { createEmptyMarketWeaponDraft, marketWeaponCategoryOptions, validateMarketWeaponDraft } from '../../utils/simulationMarketUi';
import MarketWeaponModal from '../MarketWeaponModal';
import { CompanyCashForm, CompanyIdentityForm, CompanyStockForm } from './CompanyGmForms';
import useActionToasts from '../../hooks/useActionToasts';
import { ErrorState, GameButton, GamePanel } from '../ui';

// Sekcija „Uredi“ (REQ-SW-173): GM menja identitet, novac i zalihu i rucno dodaje proizvod u kategoriji sa linijom.
function CompanyEditSection({ simulationId, detail, setDetail, onIndustryChanged }) {
  const editor = useCompanyEditor(setDetail, onIndustryChanged);
  useActionToasts({ notice: editor.message });
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const { company } = detail;
  const lineCategories = new Set(detail.lines.filter((line) => line.state !== 'sold').map((line) => line.category));
  const categoryOptions = marketWeaponCategoryOptions.filter((option) => lineCategories.has(option.value));

  const handleProductSubmit = async (draft) => {
    const validationError = validateMarketWeaponDraft(draft);
    if (validationError) {
      editor.fail(validationError);
      return;
    }
    const saved = await editor.run(() => addCompanyProduct(simulationId, company.id, draft), `Proizvod „${draft.name}“ je dodat.`);
    if (saved) setIsProductModalOpen(false);
  };

  return (
    <>
      {editor.error && !isProductModalOpen ? <ErrorState message={editor.error} /> : null}
      <div className="companies-section-grid">
        <CompanyIdentityForm key={`identity-${company.name}-${company.style}`} simulationId={simulationId} company={company} editor={editor} />
        <CompanyCashForm simulationId={simulationId} company={company} editor={editor} />
        <CompanyStockForm simulationId={simulationId} company={company} products={detail.products} editor={editor} />
        <GamePanel eyebrow="GM" title="Ručno dodavanje proizvoda" chamfered={false} className="co-form">
          <p className="so-note">Cijena se računa iz statistika; proizvod se može dodati samo u kategoriji u kojoj firma ima liniju.</p>
          <GameButton variant="primary" disabled={categoryOptions.length === 0} onClick={() => setIsProductModalOpen(true)}>Dodaj proizvod</GameButton>
        </GamePanel>
      </div>
      <MarketWeaponModal
        simulationId={simulationId}
        isOpen={isProductModalOpen}
        initialDraft={{ ...createEmptyMarketWeaponDraft(), category: categoryOptions[0]?.value ?? 'armored_vehicles', quantity: 0 }}
        isSaving={editor.isBusy}
        errorMessage={editor.error}
        title={`Novi proizvod: ${company.name}`}
        submitLabel="Dodaj proizvod"
        showQuantity
        categoryOptions={categoryOptions}
        onClose={() => setIsProductModalOpen(false)}
        onSubmit={handleProductSubmit}
      />
    </>
  );
}

export default CompanyEditSection;
