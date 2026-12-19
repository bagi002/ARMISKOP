import { KOMANDA_SYMBOLS } from '../../utils/komandaSymbols';

function KomandaSymbol({ name }) {
  return <svg className="ks-symbol" viewBox="0 0 36 24" aria-hidden="true"><path d={KOMANDA_SYMBOLS[name]} /></svg>;
}

export default KomandaSymbol;
