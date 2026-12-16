# Scrapbook

Copy [an existing scrapbook](../assets/scrapbooks/operations-logistics.json) into `assets/scrapbooks/` under a new filename.

- Set a nonempty `id` and `title`.
- Add optional `bullets` and `photoCards` arrays in display order.
- Use case-sensitive [PhotoCard](photocard.md) filename stems in `photoCards`.

To show the book in a [bento](scrapbook-bento.md), set a tile’s `scrapbookId` to the new filename without `.json`.

## Embed from the site root

```html
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<link rel="stylesheet" href="components/scrapbook/scrapbook.css">
<script type="module" src="components/scrapbook/scrapbook.js"></script>

<photo-scrapbook src="assets/scrapbooks/operations-logistics.json"></photo-scrapbook>
```
