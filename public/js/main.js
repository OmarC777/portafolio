'use strict';

const navigation = document.querySelector('#navegacion');
const menuButton = document.querySelector('.menu-toggle');
const header = navigation.closest('.site-header');
const narrowViewport = window.matchMedia('(max-width: 50rem)');
const pageLinks = Array.from(navigation.querySelectorAll('a[href^="#"]'), (link) => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));

// Enhance the menu after loading. The links stay available without JavaScript.
function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  navigation.hidden = narrowViewport.matches && !open;
}

menuButton.hidden = false;
setMenu(false);
document.body.classList.add('nav-ready');

menuButton.addEventListener('click', () => {
  setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
});

header.addEventListener('focusout', (event) => {
  const next = event.relatedTarget;
  if (menuButton.getAttribute('aria-expanded') === 'true' && next !== menuButton && !navigation.contains(next)) {
    setMenu(false);
  }
});

narrowViewport.addEventListener('change', () => {
  const focusWasInNavigation = navigation.contains(document.activeElement);
  const focusWasOnToggle = document.activeElement === menuButton;
  setMenu(false);
  if (narrowViewport.matches && focusWasInNavigation) menuButton.focus();
  if (!narrowViewport.matches && focusWasOnToggle) pageLinks[0].link.focus();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || menuButton.getAttribute('aria-expanded') !== 'true') return;
  setMenu(false);
  menuButton.focus();
});

for (const { link, section } of pageLinks) {
  link.addEventListener('click', () => {
    if (!narrowViewport.matches) return;
    section.setAttribute('tabindex', '-1');
    setMenu(false);
    section.focus({ preventScroll: true });
  });
}

const sectionLinks = new Map(pageLinks.map((entry) => [entry.link.hash, entry]));
let navigationFrame = 0;
let requestedSection = null;

function requestSection(hash) {
  const entry = sectionLinks.get(hash);
  requestedSection = entry ? { entry, reached: false } : null;
  scheduleNavigationUpdate();
}

function clearSectionRequest() {
  if (!requestedSection) return;
  requestedSection = null;
  scheduleNavigationUpdate();
}

function updateCurrentSection() {
  navigationFrame = 0;
  const root = document.documentElement;
  const scrollLimit = Math.max(0, root.scrollHeight - window.innerHeight);
  const scrollY = window.scrollY;

  // An anchor near the end of the document can settle at the scroll limit.
  // Keep its selection until the visitor resumes scrolling away from it.
  if (requestedSection) {
    const padding = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
    const sectionTop = requestedSection.entry.section.getBoundingClientRect().top + scrollY;
    const destination = Math.max(0, Math.min(scrollLimit, sectionTop - padding));
    if (Math.abs(scrollY - destination) <= 2) requestedSection.reached = true;
    else if (requestedSection.reached) requestedSection = null;
  }

  const readingLine = Math.min(160, window.innerHeight * 0.28);
  const bottom = scrollLimit > 0 && scrollY >= scrollLimit - 2;
  const current = requestedSection?.entry ?? (bottom ? pageLinks.at(-1) : pageLinks.findLast(({ section }) => (
    section.getBoundingClientRect().top <= readingLine
  )));

  for (const entry of pageLinks) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
}

function scheduleNavigationUpdate() {
  if (!navigationFrame) navigationFrame = window.requestAnimationFrame(updateCurrentSection);
}

window.addEventListener('scroll', scheduleNavigationUpdate, { passive: true });
window.addEventListener('resize', scheduleNavigationUpdate);
window.addEventListener('pageshow', () => requestSection(window.location.hash));
window.addEventListener('hashchange', () => requestSection(window.location.hash));
window.addEventListener('wheel', clearSectionRequest, { passive: true });
window.addEventListener('touchmove', clearSectionRequest, { passive: true });

document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const anchor = event.target.closest('a[href^="#"]');
  if (anchor) requestSection(anchor.hash);
});

const scrollKeys = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ']);
document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || !scrollKeys.has(event.key)) return;
  if (event.key === ' ' && event.target.closest('button, summary')) return;
  clearSectionRequest();
});

requestSection(window.location.hash);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if ('IntersectionObserver' in window) {
  const pendingReveals = new Set(document.querySelectorAll('[data-reveal]'));
  const revealObserver = new IntersectionObserver((entries) => {
    if (reducedMotion.matches) return;

    for (const entry of entries) {
      const target = entry.target;
      if (!entry.isIntersecting || !pendingReveals.delete(target)) continue;
      target.classList.add('is-revealed');
      revealObserver.unobserve(target);
    }
  }, { threshold: 0.12 });

  function syncRevealMotion() {
    revealObserver.disconnect();
    if (reducedMotion.matches) {
      document.querySelectorAll('.is-revealed').forEach((element) => element.classList.remove('is-revealed'));
      return;
    }
    pendingReveals.forEach((element) => revealObserver.observe(element));
  }

  document.addEventListener('animationend', (event) => {
    if (event.animationName === 'reveal') event.target.classList.remove('is-revealed');
  });

  reducedMotion.addEventListener('change', syncRevealMotion);
  syncRevealMotion();
}

function setupCvDownload() {
  const cvButton = document.querySelector('#cv-button');
  if (!cvButton) return;

  const cvStatus = document.querySelector('#cv-status');
  const cvFile = cvButton.dataset.cvFile.trim();

  // A configured file is fetched on demand, with feedback if it cannot be served.
  if (cvFile && window.location.protocol !== 'file:') {
    cvButton.disabled = false;
    cvStatus.textContent = '';

    cvButton.addEventListener('click', async () => {
      if (cvButton.hasAttribute('aria-busy')) return;
      cvButton.setAttribute('aria-busy', 'true');
      cvStatus.textContent = 'Preparando la descarga…';

      try {
        const response = await fetch(cvFile);
        if (!response.ok) throw new Error('Archivo no disponible');

        const documentFile = await response.blob();
        if (await documentFile.slice(0, 5).text() !== '%PDF-') throw new Error('Formato no válido');

        const objectUrl = URL.createObjectURL(documentFile);
        const download = document.createElement('a');
        download.href = objectUrl;
        download.download = 'Omar-Cruz-Ortega-CV.pdf';
        document.body.append(download);
        download.click();
        download.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        cvStatus.textContent = 'Descarga del CV iniciada.';
      } catch {
        cvStatus.textContent = 'El CV no está disponible en este momento. Puedes solicitarlo por correo.';
      } finally {
        cvButton.removeAttribute('aria-busy');
      }
    });
  } else {
    cvStatus.textContent = cvFile
      ? 'Abre el portafolio desde un servidor local para descargar el CV.'
      : 'CV disponible próximamente.';
  }
}

function setupEmailCopy() {
  const copyButton = document.querySelector('#copy-email');
  if (!copyButton) return;

  const copyStatus = document.querySelector('#copy-status');
  const contactEmail = document.querySelector('#contact-email');

  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    if (copyButton.hasAttribute('aria-busy')) return;
    copyButton.setAttribute('aria-busy', 'true');
    copyStatus.textContent = '';

    try {
      await navigator.clipboard.writeText(contactEmail.textContent.trim());
      copyStatus.textContent = 'Correo copiado al portapapeles.';
    } catch {
      copyStatus.textContent = 'No se pudo copiar el correo. Puedes seleccionar la dirección y copiarla manualmente.';
    } finally {
      copyButton.removeAttribute('aria-busy');
    }
  });
}

setupCvDownload();
setupEmailCopy();
