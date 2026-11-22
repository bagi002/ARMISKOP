import { Chip } from '../ui';
import { statusTone } from '../../utils/procurementTone';

// Status ugovora, pregovora, tendera ili ponude kao Chip kita u tonu statusa (US-UX-5).
function StatusChip({ status, label }) {
  return <Chip tone={statusTone(status)}>{label ?? status}</Chip>;
}

export default StatusChip;
