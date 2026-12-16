# Scrapbook

## Repository map

- `components/scrapbook/scrapbook.js` registers the light DOM element, fetches
  configuration and creates one existing `<photo-card src="…">` per reference.
  `scrapbook.css` handles layout. No framework, runtime package or JS build is required.
- `assets/scrapbooks/` contains the four EARS sources in display order below.
  Use these paths for integration. The portfolio loads one selected book via [ScrapbookBento](scrapbook-bento.md).
- `demo/scrapbooks/ears.html` mounts all four. The adjacent `index.html` uses
  separate local JSON fixtures for regression tests, including missing lists and shared cards.

| File in assets/scrapbooks | Cards |
| --- | ---: |
| operations-logistics.json | 6 |
| research-development.json | 12 |
| events-outreach.json | 12 |
| leadership-people-management.json | 3 |

## Add a scrapbook

Create a JSON file in a publicly served directory, for example
`demo/scrapbooks/outreach.json`. Use the following structure.

```json
{
  "id": "outreach",
  "title": "Outreach",
  "bullets": [
    "I tabled for EARS for the first time at BioFest in the fall of my sophomore year.",
    "At a staff meeting, we made a chalk drawing on Ho Plaza to promote peer mentoring."
  ],
  "photoCards": ["biofest_fa24", "clubfest_fa24", "pizza_cocoa_tabling", "chalking"]
}
```

From a page in the repository root, load the stylesheets and module once
and place an element wherever the section belongs. Adjust these document-relative
paths for nested pages. The module imports and registers PhotoCard.

```html
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<link rel="stylesheet" href="components/scrapbook/scrapbook.css">
<script type="module" src="components/scrapbook/scrapbook.js"></script>

<div class="books">
  <photo-scrapbook src="assets/scrapbooks/operations-logistics.json"></photo-scrapbook>
  <photo-scrapbook src="assets/scrapbooks/research-development.json"></photo-scrapbook>
</div>
```

The exported `Scrapbook` class registers `photo-scrapbook`. Its only input
is the `src` attribute. Set it with `setAttribute('src', url)` to switch
configurations. A change or disconnection cancels the pending configuration
request. Removing the attribute clears the section. Each instance owns its
children and renders a section with an h2, an optional ul and a gallery.

| Field | Meaning |
| --- | --- |
| id | Required nonempty string, exposed as data-scrapbook on the section |
| title | Required nonempty plain text heading |
| bullets | Optional array of plain text strings. Blank entries are skipped |
| photoCards | Optional array of PhotoCard filename stems, using letters A–Z, digits, underscores and hyphens, case sensitive |

Insert, remove or move a string in either array to edit the corresponding
list. Both follow JSON order. Omit an optional array, use null or supply
an empty array to hide that part and its spacing. The same card can appear
in multiple configurations.

The browser resolves `src` against the document base. The JSON `id` is a label,
independent of the URL and HTML id. Matching the filename is a convention.
There is no registry, directory listing, data setter or ready event.
Malformed configurations show “Scrapbook unavailable.” Non-string bullets
are ignored. Use the exact folder and file stem from `assets/photocards/<stem>/<stem>.json`.
The module resolves paths relative to its own location. Editing the metadata
ID alone does not rename the files. Keep images, captions, annotations and links
in [PhotoCard](photocard.md). The gallery inserts all elements in order before
their requests complete. Lightbox arrow navigation spans visible cards on the page.

Check the console for configuration failures. Invalid stems are skipped with
the scrapbook ID and array index. A missing metadata file triggers PhotoCard's
unavailable message and logs the requested URL. Check filename case on GitHub Pages.

## Layout

Give the host a parent with available inline width. It fills that width in
normal block flow. Container units scale the heading, bullet text and spacing.
The grid uses auto-fit with a 17rem minimum, a 1.5rem column gap and a
three-column limit. Below 17rem a card fits the available width. With a
16px root font and at least three cards, two columns start at 568px and three
at 864px. Fewer cards expand into unused tracks. Images keep their natural
proportions and each row follows its tallest card. Resizing preserves card nodes.

The host has `min-width: 0` and `container-type: inline-size`. Descendants
use `clamp()` with `cqi` units. No explicit `@container` rules, viewport
breakpoints or JS resize handlers are needed. Give flex/grid ancestors
shrinkable tracks (e.g. `minmax(0, 1fr)`) and a real width rather than relying
on intrinsic content sizing. Allow automatic height. Keep parent CSS scoped
because the site and component share the light DOM.

## Next phase – ScrapbookBento handoff

The planned square 3×3 overview has a central roles block and four preview
buttons. Replace the entire overview with a Back control and one full book.
Keep square sizing and grid constraints confined to the overview. The full
view needs normal vertical flow. Thumbnail choices and roles content remain open.

### Read preview data without mounting elements

Keep a small ordered list of the four config URLs above. Fetch each config
and use `title` as plain text and `photoCards ?? []` in array order.
Fetch metadata only for selected stems. This example assumes a future
module one directory below `components/`, alongside the scrapbook directory.

```js
const assets = new URL('../../assets/', import.meta.url);

async function readJSON(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return { data: await response.json(), url: response.url };
}

async function imageURL(stem, signal) {
  if (typeof stem !== 'string' || !/^[A-Za-z0-9_-]+$/.test(stem)) {
    throw new Error('Invalid PhotoCard stem');
  }
  const path = `photocards/${stem}/${stem}.json`;
  const { data, url } = await readJSON(new URL(path, assets), signal);
  if (!data.image) throw new Error(`Missing image in ${url}`);
  return new URL(data.image, url).href;
}
```

Use `readJSON(new URL('scrapbooks/events-outreach.json', assets), signal)`
for a book. The image resolves against the final metadata URL, including
filename case and extension. Use ordered promise results or preallocated
slots to preserve selection order. Handle individual failures with a
title-only fallback. Static images have no automatic annotations, links
or lightbox. No thumbnail derivatives exist. CSS scaling still downloads
the original, so limit the selection and avoid hidden full books.

Use a positioned native button with visible title, decorative images with
empty alt text and `<span class="expand-indicator" aria-hidden="true"></span>`.
The PhotoCard stylesheet already imports
`components/expand-indicator/expand-indicator.css`, including the SVG mask,
pointer passthrough and reduced-motion behavior. No animation JS is needed.
Keep interactive PhotoCards outside buttons and links.

### Mount and cleanup

Import the module once per document. Existing markup upgrades automatically.
For a dedicated content slot and a document-relative or absolute config URL:

```js
const book = document.createElement('photo-scrapbook');
book.setAttribute('src', configURL);
slot.replaceChildren(book);
// On return, restore the saved overview in the same slot.
slot.replaceChildren(overview);
```

Keep Back outside the book's owned children. Move focus to Back on entry
and restore focus to the originating preview on return. Reconnecting or
setting src reloads the config and cards, even if preview data was fetched.
Removing the element aborts its config request and disconnects its cards.
No destroy call or consumer listener is required. Bind parent handlers once
or use an AbortController for parent listeners and preview requests.
Avoid retaining detached books. The demo's `demo.js` slider and ResizeObserver
are page utilities and should stay out of the parent.

PhotoCard uses a WeakMap and per-trigger listeners. Its body-level dialog
closes when the **opening** card disconnects, then removes itself and the
abort listener on close. Arrow navigation can cross books, so removing only
a different currently displayed card may leave the opener's dialog active.
Keep one full book mounted and avoid switching views behind an open dialog.
Allow the close event to finish before opening another. Focus return to a
removed trigger is unreliable. No persistent Scrapbook listeners were found.
See [PhotoCard](photocard.md) for dialog, annotation and link behavior.

## Preview and test

From the repository root run the following command.

```sh
python3 -m http.server 8042 --bind 127.0.0.1
```

Open [the EARS preview](http://127.0.0.1:8042/demo/scrapbooks/ears.html) or
[the fixture demo](http://127.0.0.1:8042/demo/scrapbooks/) and adjust Container
width. The slider is limited by the available page width and lives only in the demo.

With the server running, use Node.js and installed Google Chrome on macOS.
Skip the install if the PhotoCard test environment already exists.

```sh
npm install --prefix /private/tmp/photocard-qa playwright
NODE_PATH=/private/tmp/photocard-qa/node_modules node _tools/tests/scrapbook.cjs
NODE_PATH=/private/tmp/photocard-qa/node_modules node _tools/tests/photo-card.cjs
```

Run sequentially. Concurrent runs encountered local HTTP connection resets.
The Scrapbook suite uses the four demo configurations, delays BioFest metadata to check
ordering, and checks content, geometry, image decoding, annotations, links
and browser errors. It exercises keyboard navigation and the lightbox at
1440×900 and 320×568. Instagram opens in a new tab with an intercepted
destination. No live Instagram access is needed.

Inspect the ten viewport captures, eight parent-width captures and two modal
captures in `/private/tmp/photocard-qa/scrapbooks/` for wrapping, spacing,
image placement and focus visibility. Set `SCREENSHOTS` to change the
directory or `DEMO_BASE` to point at a served site root ending in a slash.
If changing demo configurations, update the fixture list and interaction
expectations in `_tools/tests/scrapbook.cjs` accordingly.

### Handoff verification

- Both suites passed separately in Chrome without console or request errors.
  Scrapbook fixtures passed at 1920×1080, 1440×900, 1280×800, 1024×768,
  820×1180, 768×1024, 430×932, 390×844, 375×667 and 320×568. Parent widths
  were 240, 567, 568, 569, 863, 864, 865 and 1200px. PhotoCard passed
  desktop, tablet, mobile and editor round-trip checks. Its suite requires
  the raw server for the [local editor](http://127.0.0.1:8042/_tools/photo-card/).
- Separate manual/Playwright checks outside the suites loaded all 33 EARS
  images and found no horizontal overflow at 1440, 820, 390 and 320px.
  To repeat the lifecycle check, detach all books, reinsert Events & Outreach,
  open its first photo and remove the book. Five cycles each produced one
  dialog and left none after close, without console errors. This is not
  heap profiling or proof against all leaks.
- Local Jekyll 3.10.0 build included both demos, component assets and all
  42 references across 34 distinct cards with case-correct image paths.
  To repeat, run `jekyll build --destination "$(mktemp -d)"` from the root
  with Jekyll installed. Keep public files outside underscore directories.
  Jekyll excludes `_docs/` and `_tools/`. Use HTTP for fetch and modules.
- Live GitHub Pages, real devices, other browser engines, external Instagram
  content and future bento interactions remain unverified.
