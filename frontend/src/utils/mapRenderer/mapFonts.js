// Font natpisa na canvas mapi (REQ-SW-951): isti lokalni Source Sans 3 kao ostatak igre.
const MAP_FONT_FAMILY = '"Source Sans 3", "Segoe UI", sans-serif';

// Canvas se ne precrtava sam kada font stigne, pa renderer trazi jos jedno crtanje. Bez fonta ostaje zamjenski.
function whenMapFontReady(onReady, fonts = globalThis.document?.fonts) {
  if (!fonts?.load || fonts.check?.(`600 11px ${MAP_FONT_FAMILY}`, 'č')) return;
  fonts.load(`600 11px ${MAP_FONT_FAMILY}`, 'č').then(onReady, () => {});
}

export { MAP_FONT_FAMILY, whenMapFontReady };
