import { Children, cloneElement, useId } from 'react';
import { fieldControlProps, fieldIds } from '../../utils/uiKit';
import AlertMark from './AlertMark';

// Polje forme (REQ-SW-952): jedno dijete (input, select, textarea) dobija id, required, aria-invalid i vezu sa
// tekstom pomoci i greske. Vlastiti id i aria-describedby djeteta se cuvaju.
function FormField({ label, help, error, required = false, className = '', children }) {
  const autoId = useId();
  const control = Children.only(children);
  const id = control.props.id ?? autoId;
  const { helpId, errorId } = fieldIds(id);
  return (
    <div className={`ui-field ${className}`.trim()}>
      <label className="ui-field-label" htmlFor={id}>
        {label}
        {required ? <span className="ui-field-required"> (obavezno)</span> : null}
      </label>
      {cloneElement(control, fieldControlProps({ id, help, error, required, describedBy: control.props['aria-describedby'] }))}
      {help ? <p id={helpId} className="ui-field-help">{help}</p> : null}
      {error ? <p id={errorId} className="ui-field-error"><AlertMark /><span>{error}</span></p> : null}
    </div>
  );
}

export default FormField;
