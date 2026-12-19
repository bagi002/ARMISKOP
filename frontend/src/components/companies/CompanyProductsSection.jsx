import { useMemo, useState } from 'react';
import { categoryLabel } from '../../utils/procurementUi';
import { splitProductsByAvailability } from '../../utils/productLifecycleUi';
import { EmptyState, GamePanel } from '../ui';
import WithdrawnProductsTable from '../procurement/WithdrawnProductsTable';
import CompanyProductCard from './CompanyProductCard';

// Proizvodi u ponudi u mrezi kartica, povuceno naoruzanje u odvojenoj tabeli (REQ-SW-222).
function CompanyProductsSection({ detail }) {
  const [query, setQuery] = useState('');
  const threshold = Number(detail.parameters.find((parameter) => parameter.key === 'successorThreshold')?.value ?? 0.55);
  const { active, withdrawn } = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    const matches = detail.products.filter((product) => `${product.name} ${categoryLabel(product.category)}`.toLocaleLowerCase().includes(term));
    return splitProductsByAvailability(matches);
  }, [detail.products, query]);

  return (
    <section className="companies-products-section">
      <GamePanel eyebrow="Ponuda" title="Ponuda kompanije" chamfered={false} className="companies-product-toolbar">
        <div className="co-toolbar">
          <p className="so-note">{active.length} proizvoda u ponudi · Zalihe, kapacitet i interesovanje kupaca</p>
          <label>Pretraži proizvode<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Naziv ili kategorija" /></label>
        </div>
      </GamePanel>
      {active.length ? <div className="companies-product-grid">
        {active.map((product) => <CompanyProductCard key={product.id} product={product} threshold={threshold} timeline={detail.timeline} />)}
      </div> : <GamePanel chamfered={false}><EmptyState title="Nema proizvoda" message="Nema proizvoda u ponudi koji odgovaraju pretrazi." /></GamePanel>}
      <GamePanel eyebrow="Arhiva" title={`Povučeno naoružanje (${withdrawn.length})`} chamfered={false} className="companies-withdrawn-products">
        <WithdrawnProductsTable products={withdrawn} timeline={detail.timeline} showCompany={false} />
      </GamePanel>
    </section>
  );
}

export default CompanyProductsSection;
