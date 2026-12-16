# PhotoCard

Open the [local editor](http://127.0.0.1:8042/_tools/photo-card/) in Chrome or Edge. Choose a photo, enter an ID and alt text, then export to `assets/photocards/`.

The photo filename determines `<stem>/<stem>.json`. Use that exact stem in a [scrapbook](scrapbook.md). Keep the image path relative to the JSON file.

Optional fields include `caption.short`, `caption.long`, `instagramUrl` and `annotation`. Draw the annotation in the editor or set its center and radii as fractions of the image dimensions.

## Embed from the site root

```html
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<script type="module" src="components/photo-card/photo-card.js"></script>

<photo-card src="assets/photocards/biofest_fa24/biofest_fa24.json"></photo-card>
```
