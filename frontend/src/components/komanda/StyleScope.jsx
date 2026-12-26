// Okvir ekrana Komandnog stola (REQ-SW-1284, REQ-SW-1471): podloga, razmaci i stil komponenti. Isti stil nosi i <body>,
// pa ga imaju portali i svaki dio stranice koji nije u ovom okviru.
function StyleScope({ as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag {...rest} className={[className, 'ks-screen'].filter(Boolean).join(' ')} data-ui-style="komanda">
      {children}
    </Tag>
  );
}

export default StyleScope;
