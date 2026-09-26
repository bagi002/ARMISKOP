// Srafura za nepriznate ratne promene: boja drzave koja drzi celiju sa
// prugama boje zvanicne drzave.
function MapHatchPatterns({ pairs, colorOf }) {
  return (
    <defs>
      {pairs.map((pair) => (
        <pattern
          key={pair.id}
          id={pair.id}
          patternUnits="userSpaceOnUse"
          width="1.5"
          height="1.5"
          patternTransform="rotate(45)"
        >
          <rect width="1.5" height="1.5" fill={colorOf(pair.holder)} />
          <rect width="0.55" height="1.5" fill={colorOf(pair.official)} />
        </pattern>
      ))}
    </defs>
  );
}

export default MapHatchPatterns;
