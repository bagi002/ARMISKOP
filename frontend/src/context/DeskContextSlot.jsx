import { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

const DeskContextSlot = createContext(null);

// Desni dio druge trake (REQ-SW-1348): ime države, povratak i Ustanak stoje uz odredišta, pa ekran nema svoju treću
// traku. Bez druge trake (GM, zaseban prikaz) isti sadržaj ostaje na mjestu na kojem je napisan.
function DeskContext({ className = '', children }) {
  const slot = useContext(DeskContextSlot);
  const content = <div className={`${className}${slot ? ' in-hud' : ''}`.trim() || undefined}>{children}</div>;
  return slot ? createPortal(content, slot) : content;
}

const DeskContextProvider = DeskContextSlot.Provider;

export { DeskContext, DeskContextProvider };
