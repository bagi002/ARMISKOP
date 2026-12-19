// Naslov ekrana ili sekcije: nadnaslov, naslov u fontu naslova varijante i akcije desno (REQ-SW-571).
function SectionHeader({ eyebrow, title, description, actions, as: Heading = 'h2' }) {
  return (
    <header className="ui-section-header">
      <div>
        {eyebrow ? <span className="ui-eyebrow">{eyebrow}</span> : null}
        <Heading className="ui-title">{title}</Heading>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="ui-section-actions">{actions}</div> : null}
    </header>
  );
}

export default SectionHeader;
