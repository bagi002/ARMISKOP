import { PHOTO_LICENSE, SOURCES_PATH } from '../../utils/newspaper/photoLibrary';
import { usePaper } from './PaperContext';
import { PaperDocumentFoot, PaperDocumentHead } from './PaperDocument';
import { PaperIndex, PaperMasthead } from './PaperFront';
import PaperPicture from './PaperPicture';
import PaperStory, { PaperFacts } from './PaperStory';

function ContinuedHead({ block }) {
  const { places, goToPage } = usePaper();
  const page = places.storyPages.get(block.continues);
  return (
    <header className="paper-continued">
      <h3>{block.title}</h3>
      <button type="button" className="paper-jump" onClick={() => page && goToPage(page)}>Nastavak sa strane {page ?? '…'}</button>
    </header>
  );
}

function Imprint({ edition }) {
  return (
    <footer className="paper-imprint">
      <h3>Impresum</h3>
      <p>Hronika svijeta, broj {edition.turnNumber}. Vijesti, karte i grafikoni nastaju iz podataka partije.</p>
      <p>
        Fotografije su arhivske (slobodne licence, uključujući {PHOTO_LICENSE.name} i javno vlasništvo), a ilustracije su napravljene pomoću Gemini;
        nijedna ne prikazuje stvarni događaj iz igre. Autor ili oznaka „Ilustracija“ stoje uz sliku.{' '}
        <a href={SOURCES_PATH} target="_blank" rel="noreferrer">Spisak izvora</a>
      </p>
    </footer>
  );
}

// Jedan blok lista, isti pri mjerenju i na strani.
function PaperBlock({ block, growth = 0, isMeasuring = false }) {
  const pictureHeight = (block.pictureHeight ?? 0) + growth;
  if (block.kind === 'story') return <PaperStory block={block} pictureHeight={pictureHeight} isMeasuring={isMeasuring} />;
  if (block.kind === 'picture') return <PaperPicture picture={block.picture} height={pictureHeight} span={block.span} isMeasuring={isMeasuring} />;
  if (block.kind === 'masthead') return <PaperMasthead edition={block.edition} />;
  if (block.kind === 'index') return <PaperIndex block={block} />;
  if (block.kind === 'continued') return <ContinuedHead block={block} />;
  if (block.kind === 'text') return <p className="paper-story-body">{block.text}</p>;
  if (block.kind === 'facts') return <PaperFacts details={block.details} />;
  if (block.kind === 'document-head') return <PaperDocumentHead document={block.document} />;
  if (block.kind === 'document-section') return <h5 className="paper-resolution-title">{block.title}</h5>;
  if (block.kind === 'document-article') {
    return <p className="paper-resolution-text"><span className="paper-resolution-article">Član {block.number}.</span> {block.text}</p>;
  }
  if (block.kind === 'document-foot') return <PaperDocumentFoot document={block.document} isEmpty={block.isEmpty} />;
  if (block.kind === 'imprint') return <Imprint edition={block.edition} />;
  return <p className="paper-empty">Za ovo izdanje nema zabilježenih vijesti.</p>;
}

export default PaperBlock;
