# ScrapbookBento

Edit [volunteer-experience.json](../assets/scrapbook-bentos/volunteer-experience.json).

- Set a unique `id` and list the center labels in `roles`.
- Keep all four keys in `tiles` — `operations`, `research`, `events` and `leadership`.
- Set each `scrapbookId` to the case-sensitive [scrapbook](scrapbook.md) filename without `.json`.
- Set `previewPhotoCards` to an ordered list of card stems from that book. Omit it for book order or use `[]` for a title-only preview.

## Embed from the site root

```html
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="components/photo-card/photo-card.css">
<link rel="stylesheet" href="components/scrapbook/scrapbook.css">
<link rel="stylesheet" href="components/scrapbook-bento/scrapbook-bento.css">
<script type="module" src="components/scrapbook-bento/scrapbook-bento.js"></script>

<scrapbook-bento src="assets/scrapbook-bentos/volunteer-experience.json"></scrapbook-bento>
```
