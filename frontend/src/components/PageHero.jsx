import Breadcrumbs from './Breadcrumbs';

function PageHero({ title, description, actions, titleAction, crumbs }) {
  return (
    <section className="hero-card">
      {crumbs ? <Breadcrumbs crumbs={crumbs} /> : null}
      <div className="hero-title-row">
        <h1>{title}</h1>
        {titleAction ? <div className="hero-title-action">{titleAction}</div> : null}
      </div>
      <p className="hero-description">{description}</p>
      {actions ? <div className="hero-actions">{actions}</div> : null}
    </section>
  );
}

export default PageHero;
