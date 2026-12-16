import '../scrapbook-preview/scrapbook-preview.js';
import '../scrapbook/scrapbook.js';

const books = new URL('../../assets/scrapbooks/', import.meta.url);
const bookURL = id => new URL(`${id}.json`, books).href;
const areas = ['operations', 'research', 'leadership', 'roles', 'events'];
const hasText = value => typeof value === 'string' && value.trim().length > 0;

async function readJSON(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function loadPreview(tile, config, signal) {
  const scrapbookId = config?.scrapbookId;
  try {
    if (!hasText(scrapbookId) || !/^[A-Za-z0-9_-]+$/.test(scrapbookId)) {
      throw new Error('Invalid scrapbook ID');
    }
    const book = await readJSON(bookURL(scrapbookId), signal);
    if (!hasText(book.title)) throw new Error('Missing scrapbook title');
    if (signal.aborted) return;
    tile.dataset.scrapbookId = scrapbookId;
    tile.render(book, config.previewPhotoCards);
  } catch (error) {
    if (signal.aborted) return;
    console.error('Scrapbook unavailable', scrapbookId, error);
    tile.textContent = 'Scrapbook unavailable.';
  }
}

function renderOverview({ id, roles, tiles }, signal) {
  if (!hasText(id) || !Array.isArray(roles) || !roles.every(hasText) || !tiles) {
    throw new Error('Invalid bento configuration');
  }

  const overview = document.createElement('div');
  overview.className = 'bento-overview';
  overview.dataset.bento = id;
  const finishReturn = event => {
    if (event.animationName === 'bento-return') overview.classList.remove('bento-returning');
  };
  overview.addEventListener('animationend', finishReturn);
  overview.addEventListener('animationcancel', finishReturn);
  for (const area of areas) {
    const tile = document.createElement(area === 'roles' ? 'div' : 'scrapbook-preview');
    tile.className = `bento-${area}`;
    if (area === 'roles') {
      const list = document.createElement('ul');
      for (const role of roles) {
        const item = document.createElement('li');
        item.textContent = role;
        list.append(item);
      }
      tile.append(list);
    } else {
      tile.setAttribute('variant', ['operations', 'events'].includes(area) ? 'horizontal' : 'vertical');
      loadPreview(tile, tiles[area], signal);
    }
    overview.append(tile);
  }
  return overview;
}

export class ScrapbookBento extends HTMLElement {
  static observedAttributes = ['src'];
  #request;
  #selectedId = null;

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

  async #expand(overview, trigger) {
    if (this.#selectedId) return;
    const tile = trigger.closest('scrapbook-preview');
    this.#selectedId = tile.dataset.scrapbookId;
    const { signal } = this.#request;
    overview.classList.remove('bento-returning');
    tile.classList.add('bento-selected');
    overview.classList.add('bento-leaving');
    // Wait only for the selected tile, never the looping indicator inside it.
    const exit = tile.getAnimations().find(animation => animation.animationName === 'bento-leave');
    if (exit) await Promise.allSettled([exit.finished]);
    overview.classList.remove('bento-leaving');
    tile.classList.remove('bento-selected');
    if (signal.aborted) return;

    const previousTop = overview.getBoundingClientRect().top;
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'bento-back';
    back.textContent = '← Back to overview';
    const book = document.createElement('photo-scrapbook');
    book.setAttribute('src', bookURL(this.#selectedId));

    // Keep the preview buttons and loaded images for the return trip.
    overview.hidden = true;
    this.append(back, book);
    back.focus({ preventScroll: true });
    if (previousTop < parseFloat(getComputedStyle(back).scrollMarginTop) || previousTop > innerHeight / 2) {
      back.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    back.addEventListener('click', async () => {
      // Fade the entire expanded view before changing its height or scroll position.
      book.inert = true;
      this.classList.add('bento-closing');
      const fade = this.getAnimations().find(animation => animation.animationName === 'bento-close');
      if (fade) await Promise.allSettled([fade.finished]);
      this.classList.remove('bento-closing');
      if (signal.aborted) return;
      this.#selectedId = null;
      book.remove();
      back.remove();
      overview.hidden = false;
      trigger.focus({ preventScroll: true });
      window.scrollBy({ top: overview.getBoundingClientRect().top - previousTop, behavior: 'instant' });
      trigger.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      if (matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        overview.classList.add('bento-returning');
      }
    }, { once: true });
  }

  async #load() {
    this.#request?.abort();
    this.#selectedId = null;
    const request = new AbortController();
    this.#request = request;
    this.replaceChildren();
    const src = this.getAttribute('src');
    if (!src) return;

    try {
      const config = await readJSON(src, request.signal);
      if (request.signal.aborted) return;
      const overview = renderOverview(config, request.signal);
      overview.addEventListener('click', event => {
        const trigger = event.target.closest('scrapbook-preview > button');
        if (trigger) this.#expand(overview, trigger);
      });
      this.replaceChildren(overview);
    } catch (error) {
      if (request.signal.aborted) return;
      console.error('Scrapbook bento unavailable', src, error);
      this.textContent = 'Scrapbook bento unavailable.';
    }
  }
}

customElements.define('scrapbook-bento', ScrapbookBento);
