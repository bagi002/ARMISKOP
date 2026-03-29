import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';

function HomePage() {
  return (
    <>
      <PageHero
        title="ARMISKOP - Simulacija vojno-politickog sveta"
        description="Kreiraj novu simulaciju drzava, planiraj razvoj vojnih kapaciteta i vodi strategiju kroz vise poteza sa budzetima u EUR i teritorijama u km^2."
        actions={
          <>
            <Link to="/simulations/new" className="button primary">
              Kreiraj novu simulaciju
            </Link>
            <button type="button" className="button ghost" disabled>
              Pregled postojecih simulacija (uskoro)
            </button>
          </>
        }
      />

      <section className="panel-grid">
        <article className="panel-card">
          <h2>Sta dobijas odmah</h2>
          <ul>
            <li>Jasan ulaz za kreiranje simulacije</li>
            <li>Kontrolisani unos drzava, budzeta i teritorija</li>
            <li>Pripremljen API sloj za dalje funkcionalnosti</li>
          </ul>
        </article>
        <article className="panel-card">
          <h2>Sledece faze projekta</h2>
          <ul>
            <li>Pocetna tabla svake simulacije</li>
            <li>Pregled drzava, vojski i konflikata</li>
            <li>Napredni market i obracun poteza</li>
          </ul>
        </article>
      </section>
    </>
  );
}

export default HomePage;
