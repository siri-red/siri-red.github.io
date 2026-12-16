# PhotoCard integration guide

## Where to start

The GitHub Pages homepage uses Jekyll. `index.html` renders the EARS entry through
`_includes/work-entry.html` and `_includes/ears.html`. The homepage currently has
no PhotoCard initialization. For the next phase, let Scrapbook own the heading,
bullet list, ordered card references and layout. Reuse one `<photo-card>` per
reference. No framework, build step for JavaScript or changes to PhotoCard are needed.

| Path | Responsibility |
| --- | --- |
| `components/photo-card/photo-card.js` | Registers the custom element, fetches JSON, builds the figure and manages the lightbox |
| `components/photo-card/photo-card.css` | Card, dialog and overlay styles. Imports `components/expand-indicator/expand-indicator.css` |
| `components/photo-card/annotation.js` | Shared SVG renderer and style defaults |
| `components/photo-card/instagram.svg`, `components/expand-indicator/expand.svg` | Local icons |
| `assets/photocards/<stem>/<stem>.json` | Editor exports, with the corresponding photo in the same directory |
| `demo/photo-cards/index.html` | Standalone example using separate fixtures in `assets/volunteer/photo-cards/<id>/card.json` |
| `_tools/photo-card/` | Local editor UI, `editor.js` and directory writer `export.js` |
| `_tools/tests/photo-card.cjs` | Playwright regression suite |

## Public API and composition

Load these once per page. Paths here assume the root homepage. Adjust for nested pages.
The module exports the `PhotoCard` class and registers it on import. Existing markup
upgrades automatically. Do not call `customElements.define` again.

```html
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<script type="module" src="components/photo-card/photo-card.js"></script>

<photo-card src="assets/photocards/biofest_fa24/biofest_fa24.json"></photo-card>
```

The only public input is the **src attribute**. Set it with markup or
`setAttribute('src', url)`. It resolves against the document. Connecting the
element or changing the attribute fetches JSON. Disconnecting aborts the request.
The component owns its children and exposes no ready event, ID lookup or data setter.

**ID resolution belongs to the caller.** The editor names folders and JSON from
the photo filename stem. The editable JSON `id` does not control the path.
All 34 exports checked at handoff have unique IDs matching their stems and
case-correct image references. Keep that convention or supply an explicit
ID-to-URL map for exceptions. Static hosting provides no card directory index.

Example for a future module at `components/scrapbook/scrapbook.js`. Importing the
module here can replace the page's module script. Keep the stylesheet on the page.
The caller supplies an empty, dedicated `<ol>` after its heading and bullets.

```js
import '../photo-card/photo-card.js';

const assets = new URL('../../assets/photocards/', import.meta.url);

function renderPhotos(list, ids) {
  const items = ids.map(id => {
    const stem = encodeURIComponent(id);
    const item = document.createElement('li');
    const card = document.createElement('photo-card');
    card.setAttribute('src', new URL(stem + '/' + stem + '.json', assets).href);
    item.append(card);
    return item;
  });
  list.replaceChildren(...items);
}

// Inside the parent component, using its own ordered list
renderPhotos(list, ['about_ears_blurb', 'biofest_fa24', 'adv_training_schedule_fa25']);
```

Use trusted stems from the layout configuration. Create elements in reading
order so asynchronous loads cannot reorder them. Keep existing nodes on resize.
Use light DOM because page CSS and keyboard navigation depend on document selectors.
Avoid wrapping cards in links or buttons. They already contain interactive controls.

## Data contract

Illustrative JSON for a photo saved alongside its metadata.

```json
{
  "id": "fall_tabling",
  "image": "fall_tabling.jpg",
  "alt": "Volunteers behind the EARS information table.",
  "caption": { "short": "Fall tabling", "long": "We met students at the fall activities fair." },
  "instagramUrl": null,
  "annotation": {
    "circle": { "cx": 0.65, "cy": 0.42, "rx": 0.08, "ry": 0.15 },
    "showArrow": true,
    "color": "#fff16b",
    "strokeWidth": 3
  }
}
```

- The renderer requires `image`, resolved against the fetched JSON URL. Preserve
  exact filename case. The editor also requires an ID. Supply descriptive alt
  text because missing alt defaults to an empty string.
- Captions are optional plain strings. Omit or null the long caption, Instagram
  URL or annotation when unused. Position, dimensions and rotation belong to layout.
- One ellipse uses a top-left origin. Center and radii are fractions of original
  width for `cx/rx` and height for `cy/ry`. Keep radii positive and the ellipse
  inside the image. `showArrow` enables a quadratic Bézier from the bottom left
  to the lower-left perimeter. No separate arrow coordinates are stored.
- `renderAnnotation(image, annotation)` uses loaded image dimensions in the card,
  lightbox and editor. The SVG ignores pointer events. The short edge is 360
  SVG units. Defaults are six-digit hex `#fff16b`, stroke width 3 and shared
  curvature 0.18. The editor offers weights from 0.5 to 12.

## Layout and interaction constraints

- Cards are blocks with `min-width: 0`. Images fill the available width at
  intrinsic aspect ratio. Give each wrapper a usable width and automatic height.
  Allow for caption wrapping and asynchronous image loading. Use CSS on wrappers
  for placement and rotation. Avoid cropping images or overriding internal
  frame, image, button or SVG styles. No space is reserved before loading.
- The card shows the short caption. Click the photo or use Enter/Space to open
  a native modal appended to `document.body`. It shows the trimmed long caption
  or falls back to the short one. Escape, backdrop and close button dismiss it.
  Focus returns to the opener. Background scrolling locks while open. The expand
  icon respects reduced motion.
- **Arrow navigation is page-wide.** Left/right wrap through rendered, visible
  triggers in DOM order, including offscreen cards in other scrapbooks. CSS
  visual ordering does not change it. There is no per-scrapbook grouping option.
- HTTPS links on `instagram.com` or `www.instagram.com` get a separate icon on
  both views. The link preserves query parameters including `img_index`, uses
  `_blank` with `noopener noreferrer`, and leaves the lightbox state unchanged.
  Use the chosen carousel photo locally. There is no Instagram fetch or embed.
- Metadata failures display “Photo card unavailable.” and log an error.
  Missing images use native browser fallback. There is no lazy loading or
  thumbnail generation. Check network usage before mounting many full-size photos.

## Local editor and verification

From the repo root run `python3 -m http.server 8042 --bind 127.0.0.1`.
Open [the demo](http://127.0.0.1:8042/demo/photo-cards/) or
[the editor](http://127.0.0.1:8042/_tools/photo-card/). This server serves raw
files. Use Jekyll for homepage includes. Keep Jekyll enabled to exclude
`_tools/` and `_docs/` from the public build.

1. In desktop Chrome or Edge, open a local photo and optionally import its JSON.
   Drag to draw, drag inside to move, and use handles or numeric inputs to resize.
   Set color, weight, arrow, alt text, captions and URL. Preview uses the real card.
2. Export and select the project's `assets/photocards` directory when prompted.
   The editor copies the original photo, confirms JSON replacement and rejects
   different image bytes under the same filename. Copy JSON alone does not save.
   New card checks edits against the last import or successful export.
3. Add the stem to the parent's ordered references. Commit the photo and JSON
   with the page changes. Export does not publish or register the card.

With the server running, Node.js and Google Chrome installed, run in another terminal
from the repo root on macOS.

```sh
npm install --prefix /private/tmp/photocard-qa playwright
NODE_PATH=/private/tmp/photocard-qa/node_modules node _tools/tests/photo-card.cjs
```

The suite checks the demo at 1440×1000, 768×1024 and 390×844, plus keyboard
controls, reduced motion, caption fallback, SVG alignment, links, editor round
trips, unsaved-change prompts and browser errors. It relies on the three demo
fixtures and the exported `biofest_fa24` card. Instagram is intercepted and
folder selection uses browser storage. Screenshots go to
`/private/tmp/photocard-qa/screenshots` or `SCREENSHOTS`. Set `DEMO_BASE` to a
served build URL ending in a slash to test built demo assets.

The suite covers Chrome viewport emulation. Live deployment, physical devices
and the future multi-scrapbook layout need separate checks. Add integration
tests for order across sections, wrapper overflow and late image loads.
