const cards = new URL('../../assets/photocards/', import.meta.url);

async function loadPhoto(stem, image, signal) {
  try {
    if (typeof stem !== 'string' || !/^[A-Za-z0-9_-]+$/.test(stem)) {
      throw new Error('Invalid PhotoCard ID');
    }
    const response = await fetch(new URL(`${stem}/${stem}.json`, cards), { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const card = await response.json();
    if (!card.image) throw new Error('Missing image');
    if (signal.aborted) return;
    image.onerror = () => image.remove();
    image.src = new URL(card.image, response.url).href;
  } catch (error) {
    if (signal.aborted) return;
    image.remove();
    console.warn('Preview photo unavailable', stem, error);
  }
}

export class ScrapbookPreview extends HTMLElement {
  #observer;
  #request;
  #photos;
  #stems;

  render(book, selection = book.photoCards) {
    this.#stop();
    const button = document.createElement('button');
    button.type = 'button';
    const title = document.createElement('span');
    title.textContent = book.title;
    this.#photos = document.createElement('span');
    this.#photos.className = 'preview-photos';
    this.#stems = Array.isArray(selection) ? selection : [];
    const indicator = document.createElement('span');
    indicator.className = 'expand-indicator';
    indicator.setAttribute('aria-hidden', 'true');
    button.append(title, this.#photos, indicator);
    this.replaceChildren(button);
    if (this.isConnected) this.#observe();
  }

  connectedCallback() {
    this.#observe();
  }

  disconnectedCallback() {
    this.#stop();
  }

  #observe() {
    if (!this.#photos || !this.#stems.length) return;
    this.#request = new AbortController();
    const slots = [];
    this.#observer = new ResizeObserver(([{ contentRect }]) => {
      const vertical = this.getAttribute('variant') === 'vertical';
      const length = vertical ? contentRect.height : contentRect.width;
      const count = length >= 400 && !vertical ? 3 : length >= 245 ? 2 : 1;
      // Keep loaded slots in order across resizes without fetching hidden originals.
      for (const stem of this.#stems.slice(slots.length, count)) {
        const image = new Image();
        image.alt = '';
        slots.push(image);
        this.#photos.append(image);
        loadPhoto(stem, image, this.#request.signal);
      }
      slots.forEach((image, index) => { image.hidden = index >= count; });
    });
    this.#observer.observe(this);
  }

  #stop() {
    this.#observer?.disconnect();
    this.#request?.abort();
    this.#photos?.replaceChildren();
  }
}

customElements.define('scrapbook-preview', ScrapbookPreview);
