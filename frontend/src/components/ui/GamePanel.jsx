// Osnovni panel igre: tamna podloga, tanak okvir, opciono zasjeceni uglovi i akcent lijevo (REQ-SW-571).
function GamePanel({ as: Tag = 'section', eyebrow, title, accent = 'none', chamfered = true, className = '', children, ...rest }) {
  const classes = ['ui-panel', chamfered ? 'is-chamfered' : '', accent !== 'none' ? `accent-${accent}` : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <Tag className={classes} {...rest}>
      {eyebrow || title ? (
        <header className="ui-panel-head">
          {eyebrow ? <span className="ui-eyebrow">{eyebrow}</span> : null}
          {title ? <h3 className="ui-title">{title}</h3> : null}
        </header>
      ) : null}
      {children}
    </Tag>
  );
}

export default GamePanel;
