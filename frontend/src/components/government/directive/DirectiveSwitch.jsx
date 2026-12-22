// Prekidac (ukljuceno/iskljuceno) sa naslovom i opcionim objasnjenjem.
function DirectiveSwitch({ checked, disabled, onChange, title, label, description, children }) {
  return (
    <label className={`dir-switch ${checked ? 'on' : ''} ${disabled ? 'disabled' : ''}`}>
      <input type="checkbox" role="switch" aria-label={title ? undefined : label} checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="dir-switch-track" aria-hidden="true"><span /></span>
      <span className="dir-switch-text">
        {title ? <strong>{title}</strong> : null}
        {children}
        {description ? <small>{description}</small> : null}
      </span>
    </label>
  );
}

export default DirectiveSwitch;
