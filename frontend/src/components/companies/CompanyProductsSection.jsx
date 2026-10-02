import { useState } from 'react';
import { categoryLabel } from '../../utils/procurementUi';
import CompanyProductCard from './CompanyProductCard';

function CompanyProductsSection({ detail }) {
  const [showArchived, setShowArchived] = useState(false);
  const [query, setQuery] = useState('');
  const threshold = Number(detail.parameters.find((parameter) => parameter.key === 'successorThreshold')?.value ?? 0.55);
  const products = detail.products.filter((product) => (showArchived || product.phase !== 'archived')
    && `${product.name} ${categoryLabel(product.category)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  return (
    <section className="companies-products-section">
      <header className="panel-card companies-product-toolbar">
        <div><h3>Ponuda kompanije</h3><p className="muted-text">{products.length} proizvoda · Zalihe, kapacitet i interesovanje kupaca</p></div>
        <label>Pretrazi proizvode<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Naziv ili kategorija" /></label>
        <label className="procurement-checkbox"><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Arhivirani</label>
      </header>
      {products.length ? <div className="companies-product-grid">
        {products.map((product) => <CompanyProductCard key={product.id} product={product} threshold={threshold} />)}
      </div> : <p className="panel-card muted-text" role="status">Nema proizvoda koji odgovaraju izabranim filterima.</p>}
    </section>
  );
}

export default CompanyProductsSection;
