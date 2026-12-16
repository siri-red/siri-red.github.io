import '../../components/photo-card/photo-card.js';
import { photoTitle, saveCard } from './export.js';
import { renderAnnotation, annotationStyle } from '../../components/photo-card/annotation.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const image = $('image');
const preview = document.querySelector('photo-card');
const keys = ['cx', 'cy', 'rx', 'ry'];
let circle = null;
let original = null;
let drag = null;
let imageUrl, previewUrl, photoFile;
let previewing = false;
let savedData = null;
let photoHash = null;
let savedPhotoHash = null;
let saving = false;

function hasUnsavedChanges() {
  return JSON.stringify(cardData()) !== JSON.stringify(savedData) || photoHash !== savedPhotoHash;
}

function cardData() {
  return {
    id: $('cardId').value,
    image: $('path').value,
    alt: $('alt').value,
    caption: { short: $('short').value, long: $('long').value || null },
    instagramUrl: $('instagram').value || null,
    annotation: circle ? {
      circle: { ...circle }, showArrow: $('arrow').checked,
      color: $('color').value, strokeWidth: $('strokeWidth').valueAsNumber,
    } : null,
  };
}

function jsonUrl(json) {
  return URL.createObjectURL(new Blob([json], { type: 'application/json' }));
}

function render() {
  const data = cardData();
  $('weight').value = $('strokeWidth').value;
  $('save').disabled = saving || !photoFile;
  $('save').textContent = photoFile ? 'Export ' + photoTitle(photoFile) + '.json' : 'Export';
  $('output').textContent = JSON.stringify(data, null, 2);
  $('newCard').hidden = !imageUrl && !data.image;
  $('choose').textContent = imageUrl ? 'Replace image' : 'Open image';
  $('empty').hidden = !!imageUrl;
  stage.hidden = !imageUrl || previewing;
  preview.hidden = !previewing;
  $('controls').hidden = previewing;
  $('hint').hidden = !previewing;
  $('edit').setAttribute('aria-pressed', !previewing);
  $('preview').setAttribute('aria-pressed', previewing);
  $('preview').disabled = !imageUrl;
  $('geometry').disabled = $('remove').disabled = !circle;
  for (const key of keys) $(key).value = circle?.[key] ?? '';

  if (previewUrl) {
    preview.removeAttribute('src');
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }
  if (previewing) {
    previewUrl = jsonUrl(JSON.stringify({ ...data, image: imageUrl }));
    preview.setAttribute('src', previewUrl);
    return;
  }

  stage.querySelector('svg')?.remove();
  $('handles').hidden = !circle;
  if (!circle || !imageUrl) return;
  stage.append(renderAnnotation(image, data.annotation));
  const { cx, cy, rx, ry } = circle;
  Object.assign($('handles').style, {
    left: (cx - rx) * 100 + '%', top: (cy - ry) * 100 + '%',
    width: rx * 200 + '%', height: ry * 200 + '%',
  });
}

function restore() {
  $('color').value = original?.color ?? annotationStyle.color;
  $('strokeWidth').value = original?.strokeWidth ?? annotationStyle.strokeWidth;
  circle = original ? { ...original.circle } : null;
  $('arrow').checked = original ? !!original.showArrow : true;
  render();
}

function loadCard(data) {
  const c = data?.annotation?.circle;
  if (!data || typeof data.image !== 'string' || !data.image ||
      (data.annotation && (!c || !keys.every(k => Number.isFinite(c[k]) && c[k] >= 0 && c[k] <= 1)
        || !c.rx || !c.ry))) {
    throw new Error('Check the image path and normalized ellipse in this JSON.');
  }
  $('cardId').value = data.id ?? '';
  $('path').value = photoFile ? imagePath(photoFile) : data.image;
  $('alt').value = data.alt ?? '';
  $('short').value = data.caption?.short ?? '';
  $('long').value = data.caption?.long ?? '';
  $('instagram').value = data.instagramUrl ?? '';
  original = data.annotation ?? null;
  previewing = false;
  restore();
  // Compare against the imported image path even if a different photo is open.
  savedData = { ...cardData(), image: data.image };
  savedPhotoHash = $('path').value === data.image ? photoHash : null;
  $('status').textContent = imageUrl ? 'Imported. Check that the photo matches ' + data.image : 'Now open ' + data.image;
}

function imagePath(file) {
  return encodeURIComponent(file.name).replaceAll('%20', ' ');
}

async function loadImage(file) {
  // A replacement can have the same filename but different contents.
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())).join(',');
  const url = URL.createObjectURL(file);
  const test = new Image();
  test.src = url;
  try {
    await test.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Unable to display this image. Try a JPEG, PNG or WebP.');
  }
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = url;
  image.src = url;
  await image.decode();
  previewing = false;
  photoFile = file;
  photoHash = hash;
  $('path').value = imagePath(file);
  if (savedData && !savedPhotoHash && savedData.image === $('path').value) {
    savedPhotoHash = hash;
  }
  if (!$('cardId').value) $('cardId').value = photoTitle(file);
  $('status').textContent = file.name;
  render();
}

function action(button, handler) {
  $(button).onclick = async () => {
    try { await handler(); }
    catch (error) { $('status').textContent = error.message; }
  };
}
function picker(button, input, handle) {
  action(button, () => $(input).click());
  $(input).onchange = async () => {
    const file = $(input).files[0];
    $(input).value = '';
    if (!file) return;
    try { await handle(file); }
    catch (error) { $('status').textContent = error.message; }
  };
}
action('newCard', () => {
  if (hasUnsavedChanges() && !confirm('Discard unsaved changes and start a new card?')) return;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  image.removeAttribute('src');
  imageUrl = photoFile = null;
  savedData = photoHash = savedPhotoHash = null;
  original = null;
  previewing = false;
  $('details').reset();
  $('status').textContent = '';
  restore();
});
picker('choose', 'file', loadImage);
picker('import', 'json', async file => loadCard(JSON.parse(await file.text())));
action('example', async () => {
  const base = '../../assets/volunteer/photo-cards/biofest/';
  const data = await (await fetch(base + 'card.json')).json();
  const photo = await fetch(base + data.image);
  await loadImage(new File([await photo.blob()], data.image));
  loadCard(data);
  $('status').textContent = 'Biofest example loaded';
});

$('details').oninput = render;
$('details').onsubmit = event => event.preventDefault();
$('arrow').onchange = render;
$('color').oninput = $('strokeWidth').oninput = render;
action('edit', () => { previewing = false; render(); });
action('preview', () => { previewing = true; render(); });
action('remove', () => { circle = null; render(); });
action('reset', restore);

function exportText() {
  if (!$('details').reportValidity()) return;
  return JSON.stringify(cardData(), null, 2) + '\n';
}
action('copy', async () => {
  const text = exportText();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    $('status').textContent = 'JSON copied';
  } catch {
    $('output').parentElement.open = true;
    window.getSelection().selectAllChildren($('output'));
    $('status').textContent = 'JSON selected. Press ⌘C or Ctrl+C to copy.';
  }
});
action('save', async () => {
  if (!photoFile || !$('details').reportValidity()) return;
  const data = cardData();
  saving = true;
  for (const id of ['save', 'newCard', 'choose', 'import', 'example']) $(id).disabled = true;
  $('status').textContent = 'Select assets/photocards if prompted.';
  try {
    const path = await saveCard(photoFile, data);
    if (path) {
      savedData = data;
      savedPhotoHash = photoHash;
    }
    $('status').textContent = path ? 'Saved ' + path : 'Export canceled';
    if (path && hasUnsavedChanges()) $('status').textContent += ' — newer edits are unsaved.';
  } catch (error) {
    $('status').textContent = error.name === 'AbortError' ? 'Export canceled' : error.message;
  } finally {
    saving = false;
    for (const id of ['newCard', 'choose', 'import', 'example']) $(id).disabled = false;
    $('save').disabled = !photoFile;
  }
});

// All pointer positions and geometry are fractions of the displayed photo.
function clamp(n, low, high) {
  return Math.min(high, Math.max(low, n));
}
function point(event) {
  const bounds = image.getBoundingClientRect();
  return {
    x: clamp((event.clientX - bounds.left) / bounds.width, 0, 1),
    y: clamp((event.clientY - bounds.top) / bounds.height, 0, 1),
  };
}
function inside({ x, y }) {
  return circle && ((x - circle.cx) / circle.rx) ** 2 + ((y - circle.cy) / circle.ry) ** 2 <= 1;
}

stage.onpointerdown = event => {
  if (drag || event.button !== 0) return;
  const start = point(event);
  const mode = event.target.dataset.side || (inside(start) ? 'move' : 'draw');
  drag = { start, mode, before: circle, id: event.pointerId };
  stage.setPointerCapture(event.pointerId);
};

stage.onpointermove = event => {
  const p = point(event);
  if (!drag) {
    stage.style.cursor = inside(p) ? 'move' : 'crosshair';
    return;
  }
  if (drag.id !== event.pointerId) return;
  const { start, mode, before } = drag;
  if (mode === 'draw') {
    const rx = Math.abs(p.x - start.x) / 2;
    const ry = Math.abs(p.y - start.y) / 2;
    if (rx < .002 || ry < .002) return;
    circle = { cx: (start.x + p.x) / 2, cy: (start.y + p.y) / 2, rx, ry };
  } else {
    const { cx, cy, rx, ry } = before;
    const dx = p.x - start.x;
    const dy = p.y - start.y;
    circle = { ...before };
    if (mode === 'move') {
      circle.cx = clamp(cx + dx, rx, 1 - rx);
      circle.cy = clamp(cy + dy, ry, 1 - ry);
    } else if (mode === 'left' || mode === 'right') {
      circle.rx = clamp(rx + (mode === 'left' ? -dx : dx), .002, Math.min(cx, 1 - cx));
    } else {
      circle.ry = clamp(ry + (mode === 'top' ? -dy : dy), .002, Math.min(cy, 1 - cy));
    }
  }
  // Keep drawn coordinates readable without rounding imported metadata.
  for (const key of keys) {
    if (circle[key] !== before?.[key]) circle[key] = Number(circle[key].toFixed(6));
  }
  render();
};
stage.onlostpointercapture = event => {
  if (drag?.id === event.pointerId) drag = null;
};
stage.onpointercancel = () => {
  if (drag) circle = drag.before;
  drag = null;
  render();
};

for (const key of keys) {
  $(key).onchange = () => {
    const n = $(key).valueAsNumber;
    const axis = key[1];
    const center = circle['c' + axis];
    const radius = circle['r' + axis];
    if (Number.isFinite(n)) {
      circle[key] = key[0] === 'c' ? clamp(n, radius, 1 - radius)
        : clamp(n, .002, Math.min(center, 1 - center));
    }
    render();
  };
}
restore();
