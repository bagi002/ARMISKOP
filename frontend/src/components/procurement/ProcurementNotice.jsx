// Kratka napomena u tonu kita (green / gold / red / neutral); greske ucitavanja idu u ErrorState (US-UX-5).
function ProcurementNotice({ tone = 'neutral', className = '', children }) {
  return <p className={`procurement-notice tone-${tone} ${className}`.trim()} role={tone === 'neutral' ? undefined : 'status'}>{children}</p>;
}

export default ProcurementNotice;
