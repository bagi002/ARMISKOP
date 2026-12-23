import { useSyncExternalStore } from 'react';
import { getSoundVolume, subscribeSoundVolume } from '../utils/gameSound';

function useSoundVolume() {
  return useSyncExternalStore(subscribeSoundVolume, getSoundVolume, getSoundVolume);
}

export default useSoundVolume;
