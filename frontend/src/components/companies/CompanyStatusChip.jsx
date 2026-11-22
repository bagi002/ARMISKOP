import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { Chip } from '../ui';

const STATUS_TONES = { healthy: 'green', caution: 'gold', crisis: 'red' };

// Status firme kao Chip kita (REQ-SW-633): zdrava zeleno, oprez zlatno, kriza crveno.
function CompanyStatusChip({ status }) {
  return <Chip tone={STATUS_TONES[status] ?? 'neutral'}>{COMPANY_STATUS_LABELS[status] ?? status}</Chip>;
}

export default CompanyStatusChip;
