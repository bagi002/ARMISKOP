import { spanWidth } from '../../utils/newspaper/paperLayout';
import PaperBlock from './PaperBlock';

// Skriveni slog: svaki blok u širini svoje kolone, da prelom radi sa stvarnim visinama. Uklanja se čim je list prelomljen.
function PaperMeasure({ blocks, layout, measureRef }) {
  return (
    <div ref={measureRef} className="paper paper-measure" aria-hidden="true" inert="">
      {blocks.map((block) => (
        <div key={block.id} data-block={block.id} className="paper-cell" style={{ '--width': `${spanWidth(layout, block.span ?? 1)}px` }}>
          <PaperBlock block={block} isMeasuring />
        </div>
      ))}
    </div>
  );
}

export default PaperMeasure;
