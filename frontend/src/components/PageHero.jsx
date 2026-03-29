function PageHero({ title, description, actions }) {
  return (
    <section className="hero-card">
      <p className="hero-kicker">Strategic Simulation Platform</p>
      <h1>{title}</h1>
      <p className="hero-description">{description}</p>
      {actions ? <div className="hero-actions">{actions}</div> : null}
    </section>
  );
}

export default PageHero;
