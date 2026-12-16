import '../photo-card/photo-card.js';

const assets = new URL('../../assets/photocards/', import.meta.url);
const hasText = value => typeof value === 'string' && value.trim().length > 0;

function renderScrapbook({ id, title, bullets, photoCards }) {
  if (!hasText(id) || !hasText(title)) {
    throw new Error('Scrapbook requires nonempty id and title strings');
  }

  const section = document.createElement('section');
  section.dataset.scrapbook = id;
  const heading = document.createElement('h2');
  heading.textContent = title;
  section.append(heading);

  if (bullets != null && !Array.isArray(bullets)) {
    throw new Error('bullets must be an array');
  }
  const list = document.createElement('ul');
  for (const text of bullets ?? []) {
    if (!hasText(text)) continue;
    const item = document.createElement('li');
    item.textContent = text;
    list.append(item);
  }
  if (list.childElementCount) section.append(list);

  if (photoCards != null && !Array.isArray(photoCards)) {
    throw new Error('photoCards must be an array of PhotoCard IDs');
  }
  const gallery = document.createElement('div');
  gallery.className = 'scrapbook-gallery';
  for (const [index, stem] of (photoCards ?? []).entries()) {
    if (!hasText(stem) || !/^[a-zA-Z0-9_-]+$/.test(stem)) {
      console.error(`Scrapbook "${id}": invalid PhotoCard ID at photoCards[${index}]`, stem);
      continue;
    }
    const card = document.createElement('photo-card');
    card.setAttribute('src', new URL(`${stem}/${stem}.json`, assets).href);
    gallery.append(card);
  }
  if (gallery.childElementCount) section.append(gallery);
  return section;
}

export class Scrapbook extends HTMLElement {
  static observedAttributes = ['src'];
  #request;

  connectedCallback() {
    this.#load();
  }

  attributeChangedCallback() {
    if (this.isConnected && this.#request) this.#load();
  }

  disconnectedCallback() {
    this.#request?.abort();
    this.#request = null;
  }

  async #load() {
    this.#request?.abort();
    const request = new AbortController();
    this.#request = request;
    this.replaceChildren();
    const src = this.getAttribute('src');
    if (!src) return;

    try {
      const response = await fetch(src, { signal: request.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!request.signal.aborted) this.replaceChildren(renderScrapbook(data));
    } catch (error) {
      if (request.signal.aborted) return;
      console.error('Scrapbook unavailable', src, error);
      this.textContent = 'Scrapbook unavailable.';
    }
  }
}

customElements.define('photo-scrapbook', Scrapbook);
