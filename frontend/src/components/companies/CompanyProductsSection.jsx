import { useMemo, useState } from 'react';
import { categoryLabel } from '../../utils/procurementUi';
import { splitProductsByAvailability } from '../../utils/productLifecycleUi';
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
      <header className="panel-card companies-product-toolbar">
        <div><h3>Ponuda kompanije</h3><p className="muted-text">{active.length} proizvoda u ponudi · Zalihe, kapacitet i interesovanje kupaca</p></div>
        <label>Pretrazi proizvode<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Naziv ili kategorija" /></label>
      </header>
      {active.length ? <div className="companies-product-grid">
        {active.map((product) => <CompanyProductCard key={product.id} product={product} threshold={threshold} timeline={detail.timeline} />)}
      </div> : <p className="panel-card muted-text" role="status">Nema proizvoda u ponudi koji odgovaraju pretrazi.</p>}
      <section className="panel-card companies-withdrawn-products">
        <div className="market-history-header">
          <h3>Povuceno naoruzanje</h3>
          <p className="muted-text">Ukupno: {withdrawn.length}</p>
        </div>
        <WithdrawnProductsTable products={withdrawn} timeline={detail.timeline} showCompany={false} />
      </section>
    </section>
  );
}

export default CompanyProductsSection;
