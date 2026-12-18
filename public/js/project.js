'use strict';

const galleryDialog = document.querySelector('#gallery-dialog');
const galleryItems = Array.from(document.querySelectorAll('.gallery-open'));

if (galleryDialog && typeof galleryDialog.showModal === 'function' && galleryItems.length) {
  const title = document.querySelector('#gallery-title');
  const image = document.querySelector('#gallery-full');
  const caption = document.querySelector('#gallery-caption');
  const counter = document.querySelector('#gallery-count');
  const closeButton = document.querySelector('#gallery-close');
  const previousButton = document.querySelector('#gallery-previous');
  const nextButton = document.querySelector('#gallery-next');
  let current = 0;
  let opener;

  function showCapture(index) {
    current = (index + galleryItems.length) % galleryItems.length;
    const item = galleryItems[current];
    const itemCaption = item.closest('figure').querySelector('figcaption');
    title.textContent = itemCaption.querySelector('h4').textContent;
    caption.textContent = itemCaption.querySelector('p').textContent;
    image.alt = item.querySelector('img').alt;
    image.src = item.href;
    counter.textContent = (current + 1) + ' de ' + galleryItems.length;
  }

  galleryItems.forEach((item, index) => {
    item.setAttribute('aria-haspopup', 'dialog');
    item.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = item;
      showCapture(index);
      galleryDialog.showModal();
      closeButton.focus();
    });
  });

  closeButton.addEventListener('click', () => galleryDialog.close());
  previousButton.addEventListener('click', () => showCapture(current - 1));
  nextButton.addEventListener('click', () => showCapture(current + 1));

  galleryDialog.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showCapture(current + (event.key === 'ArrowRight' ? 1 : -1));
  });

  // Native Escape closes the dialog. Restore the exact thumbnail for every exit path.
  galleryDialog.addEventListener('close', () => {
    opener?.focus({ preventScroll: true });
    opener = null;
    image.removeAttribute('src');
  });
}
