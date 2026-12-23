import useCountUp from '../../hooks/useCountUp';

// Broj koji se pri promjeni odbroji (REQ-SW-1414). Tačna vrijednost je odmah u DOM-u za čitač ekrana, a odbrojavanje je samo prikaz.
function CountingNumber({ value, format, subject }) {
  const shown = useCountUp(value, subject);
  if (shown === null) return format(value);
  return <><span className="visually-hidden">{format(value)}</span><span aria-hidden="true">{format(shown)}</span></>;
}

export default CountingNumber;
