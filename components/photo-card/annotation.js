// SVG units are relative to a 360-unit short edge, regardless of orientation.
export const annotationStyle = {
  color: '#fff16b',
  strokeWidth: 3,
  curvature: 0.18,
};

function svgElement(name, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  return node;
}

export function renderAnnotation(image, annotation, style = annotationStyle) {
  const { cx, cy, rx, ry } = annotation?.circle ?? {};
  if (![cx, cy, rx, ry].every(Number.isFinite) || rx <= 0 || ry <= 0) return null;

  const color = /^#[0-9a-f]{6}$/i.test(annotation.color) ? annotation.color : style.color;
  const weight = annotation.strokeWidth;
  const strokeWidth = Number.isFinite(weight) && weight > 0 ? weight : style.strokeWidth;
  const scale = 360 / Math.min(image.naturalWidth, image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  const svg = svgElement('svg', {
    class: 'photo-annotation', 'aria-hidden': 'true',
    viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none',
    fill: 'none', stroke: color, 'stroke-width': strokeWidth,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  });
  svg.append(svgElement('ellipse', { cx: cx*w, cy: cy*h, rx: rx*w, ry: ry*h }));
  if (!annotation.showArrow) return svg;

  // The ellipse's lower-left point at 135 degrees, in image coordinates.
  const x = (cx - rx * Math.SQRT1_2) * w;
  const y = (cy + ry * Math.SQRT1_2) * h;
  const startX = 14;
  const startY = h - 14;
  const dx = x - startX;
  const dy = y - startY;
  // Bend the quadratic curve by offsetting its midpoint along the normal.
  const controlX = startX + dx / 2 + dy * style.curvature;
  const controlY = startY + dy / 2 - dx * style.curvature;
  const angle = Math.atan2(y - controlY, x - controlX);
  const length = Math.min(13, Math.hypot(dx, dy) / 3);
  const wing = a => `${x - length * Math.cos(a)} ${y - length * Math.sin(a)}`;
  svg.append(svgElement('path', {
    d: `M ${startX} ${startY} Q ${controlX} ${controlY} ${x} ${y}
        M ${wing(angle - 0.48)} L ${x} ${y} ${wing(angle + 0.48)}`,
  }));
  return svg;
}
