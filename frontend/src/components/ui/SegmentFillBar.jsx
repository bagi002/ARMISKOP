// Višesegmentna SVG traka (usmerenje, izvori znanja) bez inline width stilova (REQ-SW-630).
function SegmentFillBar({ segments = [], className = '', label = 'Udio' }) {
  let cursor = 0;
  const rects = [];
  for (const segment of segments) {
    const width = Math.max(0, Math.min(100 - cursor, Number(segment.width) || 0));
    if (width > 0) {
      rects.push({ key: segment.key, className: segment.className || '', x: cursor, width });
      cursor += width;
    }
  }
  return (
    <span className={`ui-segment-bar ${className}`.trim()}>
      <svg viewBox="0 0 100 6" preserveAspectRatio="none" role="img" aria-label={label}>
        <rect className="ui-fill-track" width="100" height="6" />
        {rects.map((rect) => (
          <rect key={rect.key} className={`ui-segment-value ${rect.className}`.trim()} x={rect.x} width={rect.width} height="6" />
        ))}
      </svg>
    </span>
  );
}

export default SegmentFillBar;
