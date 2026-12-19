import { UiStyleProvider } from '../../context/UiStyleContext';

// Granica stila modula (REQ-SW-1284): isti element uvijek postoji, a atribut se dodaje ili skida. Zato uključivanje i
// povratak prikaza ne montiraju stranicu ponovo, a dijalozi iz portala nasljeđuju stil kroz kontekst.
function StyleScope({ active = true, as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <UiStyleProvider value={active ? 'komanda' : null}>
      <Tag {...rest} className={[className, active ? 'ks-screen' : ''].filter(Boolean).join(' ') || undefined}
        data-ui-style={active ? 'komanda' : undefined}>
        {children}
      </Tag>
    </UiStyleProvider>
  );
}

export default StyleScope;
