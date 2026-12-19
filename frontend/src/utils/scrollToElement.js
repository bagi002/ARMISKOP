import { isMotionReduced } from './motionPreference.js';

// Pomjeranje ekrana do elementa (REQ-SW-1192): glatko, a uz smanjeno kretanje odmah na isti položaj. CSS scroll-behavior
// ne mijenja izričitu opciju JS poziva, zato svako pomjeranje iz koda ide ovuda.
function scrollToElement(element, options = {}) {
  element?.scrollIntoView?.({ ...options, behavior: isMotionReduced() ? 'instant' : 'smooth' });
}

export { scrollToElement };
