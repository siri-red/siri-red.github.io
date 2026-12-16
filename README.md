# Siri’s portfolio

## PhotoCard quick start

From the repository root, run this local static server.

```sh
python3 -m http.server 8042 --bind 127.0.0.1
```

Open the [PhotoCard demo](http://127.0.0.1:8042/demo/photo-cards/) or the
[local editor](http://127.0.0.1:8042/_tools/photo-card/). Use HTTP so browser modules
and JSON requests work. This server serves the source files directly. The main
portfolio uses Jekyll includes, so preview the homepage through Jekyll instead.

### Make a new card

1. Give the photo a unique filename such as `fall-tabling.jpg`. Choose a browser-readable
   format such as JPEG, PNG or WebP. Avoid leading dots and underscores.
2. In desktop Chrome or Edge, choose **Open image**. Enter a unique card ID,
   descriptive alt text and captions. Add the complete Instagram post URL if needed.
   Use a local copy of the desired carousel image.
3. Optionally drag across the photo to draw an ellipse. Drag inside to move it.
   The side dots adjust width and the top and bottom dots adjust height. You can
   also edit the center and radii numerically. Set the color, weight and arrow.
   **Remove** clears the overlay. **Reset annotation** restores the imported
   annotation or clears a new one.
4. Select **Preview card** to check the actual component and lightbox.
5. Choose **Export fall-tabling.json**. On first export, select the repository’s
   `assets/photocards` directory and grant write access. Create that directory
   if missing. The editor remembers the selection until reload. It writes
   `fall-tabling/fall-tabling.json` and a byte-for-byte photo copy beside it.
   It prompts before replacing existing JSON and refuses to overwrite a different
   image with the same filename. **Copy JSON** provides a manual alternative.
6. To resume, open the matching photo and import the saved JSON.
   **Replace image** keeps your current details. **New card** clears them.
   Export before closing the tab, importing another card or trying the example.
7. Add the element below wherever the card belongs. Include both exported files
   when committing the page. Export alone does not add the card to a page or
   publish it. Originals can contain location metadata, so review before publishing.

### Component API

Load the stylesheet and ES module once per page. These example paths are for
the site root. Adjust them relative to the HTML file on nested pages.

```html
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<script type="module" src="components/photo-card/photo-card.js"></script>

<photo-card src="assets/photocards/fall-tabling/fall-tabling.json"></photo-card>
```

Repeat the element for each card. Its only input is the `src` attribute.
Changing it reloads the card. The JSON URL resolves against the page, and
the photo URL resolves against the JSON file. Set width, rotation and positioning
on a layout wrapper. The card fills its parent and retains the image’s aspect ratio.

The short caption appears under the image. Click the image or press Enter or
Space on its button to open the lightbox. The long caption replaces the short
one when present. Left and right arrows cycle through displayed cards in DOM
order. Escape, the close button or clicking the backdrop dismisses the dialog.
Focus returns to the original trigger. The separate Instagram link appears in
both views and opens a new tab. No Instagram content is fetched by the component.

### JSON schema

```json
{
  "id": "fall-tabling",
  "image": "fall-tabling.jpg",
  "alt": "Volunteers standing behind the EARS information table.",
  "caption": {
    "short": "Fall tabling",
    "long": "We met students at the fall activities fair."
  },
  "instagramUrl": null,
  "annotation": {
    "circle": { "cx": 0.65, "cy": 0.42, "rx": 0.08, "ry": 0.15 },
    "showArrow": true,
    "color": "#fff16b",
    "strokeWidth": 3
  }
}
```

- The editor requires a card ID and a photo. The renderer requires the image
  path and defaults missing alt text to an empty string. Supply alt text for
  meaningful photos. Captions are optional plain text.
- Omit `instagramUrl` or set it to null to hide the link. Use an HTTPS
  instagram.com or www.instagram.com URL, including any `img_index` query.
- Omit `annotation` or set it to null for no overlay. For one ellipse, measure
  `cx` and `rx` as fractions of image width and `cy` and `ry` as fractions of
  height, from the upper left. Keep radii positive and the ellipse inside the
  photo. Set `showArrow` to true to generate the curved arrow.
- Color is a six-digit hex value. Line weight uses SVG units with 360 units
  along the shorter image edge. The editor provides 0.5–12 in half steps.
  The example shows the defaults. Shared defaults and curvature live in
  `annotationStyle` in `annotation.js`.

### File guide

| Path | Purpose |
| --- | --- |
| `components/photo-card/photo-card.js` | Custom element, photo frame and native modal dialog |
| `components/photo-card/photo-card.css` | Card, overlay and lightbox styles |
| `components/photo-card/annotation.js` | Shared SVG renderer for loaded images |
| `components/photo-card/instagram.svg` | Local link icon |
| `components/expand-indicator/` | Reusable icon and reduced-motion-aware animation |
| `assets/photocards/<title>/` | Exported photo and matching JSON |
| `assets/volunteer/photo-cards/<id>/` | Original demo fixtures with card.json |
| `demo/photo-cards/` | Standalone demo and example layout |
| `_tools/photo-card/` | Local editor HTML, CSS, editor.js and export.js |
| `_tools/tests/photo-card.cjs` | Playwright checks and screenshots |

For another expand control, load `components/expand-indicator/expand-indicator.css`
and put `<span class="expand-indicator" aria-hidden="true"></span>` inside a
positioned button with an accessible name.

### Verification

The site needs no JavaScript build step. Keep GitHub Pages’ Jekyll processing
enabled so the homepage includes render and the local `_tools` folder stays
out of the generated site. Use exact filename casing.

To repeat the tests, run the local server above, install Chrome, and run these
commands with Node.js and npm from the repository root. The current editor
fixture is `assets/photocards/biofest_fa24/biofest_fa24.json` and its image.

```sh
npm install --prefix /private/tmp/photocard-qa playwright
NODE_PATH=/private/tmp/photocard-qa/node_modules node _tools/tests/photo-card.cjs
```

Screenshots go to `/private/tmp/photocard-qa/screenshots` by default. Set
`SCREENSHOTS` for another path. Set `DEMO_BASE` to a served build URL with
a trailing slash to test a Jekyll build while keeping the editor on port 8042.
The tests intercept Instagram requests and use temporary browser storage for
export, leaving project photos and JSON untouched.
