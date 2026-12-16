import { renderAnnotation } from './annotation.js';

function photoFrame(image, annotation) {
  const frame = document.createElement('span');
  frame.className = 'photo-frame';
  frame.append(image);
  if (annotation?.circle) {
    const draw = () => {
      const overlay = renderAnnotation(image, annotation);
      if (overlay) frame.append(overlay);
    };
    if (image.naturalWidth) draw();
    else image.addEventListener('load', draw, { once: true });
  }
  return frame;
}

const photos = new WeakMap();

export class PhotoCard extends HTMLElement {
  static observedAttributes = ['src'];
  #request;

  connectedCallback() {
    this.#load();
  }

  attributeChangedCallback() {
    // During upgrade, the initial src callback precedes connectedCallback.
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
      if (!response.ok) throw new Error('Card metadata unavailable');
      const card = await response.json();
      if (!card.image) throw new Error('Missing image');

      const figure = document.createElement('figure');
      const image = new Image();
      image.alt = card.alt ?? '';
      image.src = new URL(card.image, response.url).href;
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'photo-trigger';
      trigger.setAttribute('aria-haspopup', 'dialog');
      const label = card.caption?.short || image.alt || 'Photo';
      trigger.setAttribute('aria-label', `Enlarge photo — ${label}`);
      const indicator = document.createElement('span');
      indicator.className = 'expand-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      trigger.append(photoFrame(image, card.annotation), indicator);
      figure.append(trigger);
      const instagram = createInstagramLink(card.instagramUrl, label);
      if (instagram) figure.append(instagram);
      photos.set(trigger, { image, caption: card.caption, annotation: card.annotation, label, instagram });
      trigger.addEventListener('click', () => {
        openLightbox(trigger, request.signal);
      });

      if (card.caption?.short) {
        const caption = document.createElement('figcaption');
        caption.textContent = card.caption.short;
        figure.append(caption);
      }
      if (!request.signal.aborted) this.replaceChildren(figure);
    } catch (error) {
      if (!request.signal.aborted) {
        this.textContent = 'Photo card unavailable.';
        console.error(src, error);
      }
    }
  }
}

customElements.define('photo-card', PhotoCard);

function createInstagramLink(url, label) {
  if (!url) return null;
  const link = document.createElement('a');
  link.href = url;
  if (link.protocol !== 'https:' || !/^(www\.)?instagram\.com$/.test(link.hostname)) {
    return null;
  }
  link.className = 'photo-instagram';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-label', `View Instagram post in a new tab — ${label}`);
  return link;
}

function openLightbox(current, signal) {
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'photo-close';
  close.setAttribute('aria-label', 'Close photo');
  close.autofocus = true;

  const content = document.createElement('div');
  content.setAttribute('aria-live', 'polite');
  content.setAttribute('aria-atomic', 'true');
  dialog.append(close, content);

  function showPhoto(trigger) {
    current = trigger;
    const { image, caption, annotation, label, instagram } = photos.get(trigger);
    const previousLink = dialog.querySelector('.photo-instagram');
    if (previousLink && previousLink === document.activeElement) close.focus();
    previousLink?.remove();
    if (instagram) close.after(instagram.cloneNode());
    dialog.setAttribute('aria-label', label);
    content.replaceChildren(photoFrame(image.cloneNode(), annotation));
    const text = caption?.long?.trim() || caption?.short;
    if (text) {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      content.append(paragraph);
    }
    dialog.scrollTop = 0;
  }

  showPhoto(current);
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const cards = [...document.querySelectorAll('photo-card .photo-trigger')]
      .filter(trigger => photos.has(trigger) && trigger.getClientRects().length &&
        getComputedStyle(trigger).visibility === 'visible');
    if (!cards.length) return;
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const index = cards.indexOf(current);
    const next = index < 0 ? (step > 0 ? 0 : cards.length - 1)
      : (index + step + cards.length) % cards.length;
    if (cards[next] !== current) showPhoto(cards[next]);
  });

  const dismiss = () => dialog.close();
  close.addEventListener('click', dismiss);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
  });

  // Native modal dialogs handle Escape, focus containment and focus return.
  signal.addEventListener('abort', dismiss, { once: true });
  dialog.addEventListener('close', () => {
    signal.removeEventListener('abort', dismiss);
    dialog.remove();
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
}
