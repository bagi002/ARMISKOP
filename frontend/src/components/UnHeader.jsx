import { toUnStatTiles } from '../utils/unScreenUi';
import DossierHeader from './dossier/DossierHeader';
import { Chip } from './ui';

// Zaglavlje UN stranice kao dosije (REQ-SW-208, REQ-SW-591): plava traka UN-a, amblem i metrike kao StatTile.
function UnHeader({ simulationName, metrics }) {
  return (
    <DossierHeader
      color="var(--ui-blue)"
      emblem="UN"
      eyebrow={`${simulationName} · Ujedinjene nacije`}
      title="Medjunarodna organizacija"
      badges={<Chip tone="blue">UN</Chip>}
      relation={<span>Skupstina clanica, rezolucije i njihovo sprovodjenje, i trezor iz kog se finansiraju krediti i UN vojske.</span>}
      tiles={toUnStatTiles(metrics)}
    />
  );
}

export default UnHeader;
