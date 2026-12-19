// Osnovni panel igre: miran okvir, opciono akcent lijevo (REQ-SW-571).
// `main` (REQ-SW-952) oznacava jedan glavni panel ekrana: u Stabu dobija mrezu karte i zasjecen ugao, u Atlasu ostaje miran.
// `chamfered` je ostao samo zbog starih poziva i nema uticaja: ugao odredjuje varijanta, ne ekran.
function GamePanel({ as: Tag = 'section', eyebrow, title, accent = 'none', main = false, chamfered: _chamfered, className = '', children, ...rest }) {
  const classes = ['ui-panel', main ? 'ui-main-panel' : '', accent !== 'none' ? `accent-${accent}` : '', className]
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
