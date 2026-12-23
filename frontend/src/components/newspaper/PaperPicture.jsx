import { PHOTO_LICENSE } from '../../utils/newspaper/photoLibrary';
import PaperChart from './PaperChart';
import PaperMap from './PaperMap';

function PhotoCaption({ photo }) {
  if (photo.kind === 'illustration') {
    return <figcaption>{photo.caption}. <span>Ilustracija: {photo.author}</span></figcaption>;
  }
  return <figcaption>{photo.caption}. <span>Arhivska fotografija: {photo.author}, {photo.license ?? PHOTO_LICENSE.name}</span></figcaption>;
}

// Slika u listu: arhivska fotografija, ilustracija, karta iz partije ili grafikon. Pri mjerenju se crta samo prazan okvir iste visine.
function PaperPicture({ picture, height, span, isMeasuring }) {
  if (picture.kind === 'chart') return <PaperChart chart={picture.chart} height={height} />;
  const frame = { '--paper-picture': `${height}px` };
  if (picture.kind === 'map') {
    return (
      <figure className="paper-picture is-map" style={frame}>
        <div className="paper-picture-frame">{isMeasuring ? null : <PaperMap picture={picture} height={height} span={span} />}</div>
        <figcaption>{picture.caption}</figcaption>
      </figure>
    );
  }
  const { photo } = picture;
  return (
    <figure className={`paper-picture is-photo${photo.isColor ? ' is-color' : ''}`} style={frame}>
      <div className="paper-picture-frame">
        {isMeasuring ? null : <img src={photo.src} alt={photo.caption} draggable="false" />}
      </div>
      <PhotoCaption photo={photo} />
    </figure>
  );
}

export default PaperPicture;
