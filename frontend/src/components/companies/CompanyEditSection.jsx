import { useState } from 'react';
import { addCompanyProduct } from '../../api/simulationCompaniesApi';
import useCompanyEditor from '../../hooks/useCompanyEditor';
import { createEmptyMarketWeaponDraft, marketWeaponCategoryOptions, validateMarketWeaponDraft } from '../../utils/simulationMarketUi';
import MarketWeaponModal from '../MarketWeaponModal';
import { CompanyCashForm, CompanyIdentityForm, CompanyStockForm } from './CompanyGmForms';

// Sekcija „Uredi“ (REQ-SW-173): GM menja identitet, novac i zalihu i rucno dodaje proizvod u kategoriji sa linijom.
function CompanyEditSection({ simulationId, detail, setDetail, onIndustryChanged }) {
  const editor = useCompanyEditor(setDetail, onIndustryChanged);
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
      {editor.error && !isProductModalOpen ? <p className="form-message error">{editor.error}</p> : null}
      {editor.message ? <p className="form-message success">{editor.message}</p> : null}
      <div className="companies-section-grid">
        <CompanyIdentityForm key={`identity-${company.name}-${company.style}`} simulationId={simulationId} company={company} editor={editor} />
        <CompanyCashForm simulationId={simulationId} company={company} editor={editor} />
        <CompanyStockForm simulationId={simulationId} company={company} products={detail.products} editor={editor} />
        <section className="panel-card">
          <h3>Rucno dodavanje proizvoda</h3>
          <p className="muted-text">Cena se racuna iz statistika; proizvod se moze dodati samo u kategoriji u kojoj firma ima liniju.</p>
          <button type="button" className="button primary" disabled={categoryOptions.length === 0} onClick={() => setIsProductModalOpen(true)}>Dodaj proizvod</button>
        </section>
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
