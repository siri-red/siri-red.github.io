# ScrapbookBento and ScrapbookPreview

## Embed a bento

Load these files once in the document head. Paths assume a page at the site root.
Prefix them and the configuration path with ../../ for the two-level demo.

```html
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<link rel="stylesheet" href="components/scrapbook/scrapbook.css">
<link rel="stylesheet" href="components/scrapbook-bento/scrapbook-bento.css">
<script type="module" src="components/scrapbook-bento/scrapbook-bento.js"></script>
```

Place the element inside a block with available width and automatic height.

```html
<div class="experience">
  <scrapbook-bento src="assets/scrapbook-bentos/volunteer-experience.json"></scrapbook-bento>
</div>
```

The parent page can set, for example, `.experience { max-width: 54rem; margin-inline: auto; }`.
Allow flex and grid ancestors to shrink with min-width: 0 or minmax(0, 1fr).
The component uses light DOM. Scope page styles to avoid overriding its buttons,
lists, or images. No framework, build step or server-side API is needed.

## Files and API

- `components/scrapbook-bento/scrapbook-bento.js` exports ScrapbookBento and
  registers `scrapbook-bento`. Its only input is the document-relative or absolute
  `src` attribute. Set it with setAttribute to reload. Removing it clears the host.
  A disconnect or replacement aborts pending configuration requests. The host owns
  its children. Each instance manages its own selection and focus.
- `components/scrapbook-bento/scrapbook-bento.css` owns grid, roles, Back and
  transitions. It imports the preview stylesheet.
- `components/scrapbook-preview/scrapbook-preview.js` exports ScrapbookPreview
  and registers `scrapbook-preview`. Its adjacent CSS imports the shared expand
  indicator. The parent sets `variant` to horizontal or vertical and calls
  `preview.render(book, previewPhotoCards)` with parsed Scrapbook data and
  an optional ordered array of stems. For standalone use, load its module and
  stylesheet, give the element a width and height and handle click on the host.
  It creates one native button with plain title and decorative images.
- `demo/scrapbook-bento/index.html` uses the existing demo/scrapbooks width
  tester. Its slider and page layout are development utilities.
- `_tools/tests/scrapbook-bento.cjs` runs the browser checks. Jekyll keeps
  _tools and _docs outside the published site.

## Edit the content

Edit `assets/scrapbook-bentos/volunteer-experience.json` or copy it and point
another instance at the copy. The current configuration is shown below.

```json
{
  "id": "volunteer-experience",
  "roles": [
    "Co-President",
    "Advanced Training Lead",
    "Peer Mentor"
  ],
  "tiles": {
    "operations": {
      "scrapbookId": "operations-logistics",
      "previewPhotoCards": ["ch_storage_closet_2", "wsh_storage", "ch_storage_temp_room"]
    },
    "research": {
      "scrapbookId": "research-development",
      "previewPhotoCards": ["cat_mood_meter", "lions_mood_meter"]
    },
    "events": { "scrapbookId": "events-outreach" },
    "leadership": { "scrapbookId": "leadership-people-management" }
  }
}
```

- Give each configuration a unique nonempty `id`. It becomes data-bento on
  the overview. Repeated instances can safely use the same file.
- Edit or reorder the nonempty strings in `roles`. CSS displays them in
  lowercase in the noninteractive center. Retest the smallest width after edits.
- Keep all four area keys. Change `scrapbookId` to the case-sensitive filename
  stem in `assets/scrapbooks/`. Keep the JSON id aligned with the filename.
  Edit titles, bullets and the full gallery in the [Scrapbook](scrapbook.md) file.
- For a custom photo order add `previewPhotoCards` to a tile. Choose stems from
  that book's photoCards array. Omit the property to use the book order or use
  [] for a title-only preview. The selection affects only the preview.
  The component accepts letters, digits, underscores and hyphens in stems.
  It resolves `assets/photocards/<stem>/<stem>.json` relative to the module
  and resolves image against the final metadata URL. See [PhotoCard](photocard.md).
  Missing images drop out independently. A failed book shows an unavailable
  message. Check the console, filename case and network requests when diagnosing.

## Layout and navigation

Only the overview is square. Equal tracks and named areas preserve this placement.

```text
operations operations research
leadership roles      research
leadership events     events
```

Gaps, padding and type respond to the bento's inline size. A container query
adjusts text through 30rem. ResizeObserver measures each tile's long edge.
Below 245px it shows one photo, from 245px it shows two, and horizontal
tiles can show three from 400px. With current gaps these changes occur near
371px and 605px of parent width. Images use object-fit: cover. The observer
requests extra photos as space grows and retains loaded slots when shrinking.
Thumbnails have no interactive PhotoCard children. The original files can
be several megabytes each. There are no thumbnail derivatives.

Enter, Space or click selects a preview. The overview recedes, then hides
in place while one photo-scrapbook mounts with its configuration URL.
Back receives focus. The existing book fetches its content again and grows
in normal document flow. Back fades out the expanded view, removes the book,
restores the previous overview position and focuses the original button.
Reduced motion skips the transitions and indicator pulse. The current
PhotoCard lightbox navigates across visible cards on the page, including
other expanded instances. Escape closes it before Back can be used.

## Run and verify

From the repository root, serve raw files over HTTP so the local editor
is available for the PhotoCard tests.

```sh
python3 -m http.server 8042 --bind 127.0.0.1
```

Open [the isolated demo](http://127.0.0.1:8042/demo/scrapbook-bento/).
The slider starts at 640px and is limited by the space available.
Use Node.js and installed Google Chrome. In a second terminal on macOS,
skip the npm install if the existing test environment is available.

```sh
npm install --prefix /private/tmp/photocard-qa playwright
export NODE_PATH=/private/tmp/photocard-qa/node_modules
node _tools/tests/scrapbook-bento.cjs
node _tools/tests/scrapbook.cjs
node _tools/tests/photo-card.cjs
```

Run sequentially. Set DEMO_BASE to an alternate site root ending in a slash.
SCREENSHOTS overrides the output directory. The bento suite writes component
captures named by viewport and state under `/private/tmp/photocard-qa/bento/`.
It uses the volunteer configuration and expects the Events book's first
card to have an annotation, caption and Instagram link. Update that fixture
expectation if changing the event gallery. Review the captures for text
wrapping, image crops and focus indicators after content changes.

## Verification and limits

Chrome passed at 1920×1080, 1440×900, 1280×800, 1024×768, 820×1180,
768×1024, 430×932, 390×844, 375×667 and 320×568. Independent widths
were 240, 288, 370, 371, 480, 481, 604, 605, 640, 864 and 1200px.
The suite checks the overview and one expanded book per viewport, cycling
all four books, normal and reduced motion, focus and scroll restoration,
lightbox navigation, and concurrent instances. Both dependency suites passed.
A local Jekyll build included the public demo and assets.

The supplied roles fit at 240px with 11px text. Longer replacements, narrower
containers and user font overrides may need design review. Physical devices,
other browser engines and live GitHub Pages remain unverified. The portfolio
mounts the volunteer configuration below the EARS paragraph in `_includes/ears.html`.
The Work article controls the width and style.css reserves scroll space for the sticky nav.
