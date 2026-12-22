import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

const card = document.querySelector('#winter-diary-card');
const stage = card?.querySelector('.work-project-demo');
const gallery = card?.querySelector('.winter-diary-gallery');
const toggle = card?.querySelector('.winter-diary-toggle');
const lightbox = card?.querySelector('.winter-diary-lightbox');
const lightboxImage = card?.querySelector('.winter-diary-lightbox-image');
const lightboxClose = card?.querySelector('.winter-diary-lightbox-close');

if (card && stage && gallery && lightbox && lightboxImage && lightboxClose) {
  let previewTimer = 0;
  let activeImage = null;
  let touchStartedOpen = false;
  const lightboxHome = lightbox.parentElement;
  const lightboxNext = lightbox.nextElementSibling;

  const canPreview = () => !stage.hasAttribute('aria-hidden')
    && !stage.closest('.moving, .dragging, .switching');

  const showGallery = () => {
    if (!canPreview()) return;
    window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => {
      if (canPreview() && stage.matches(':hover, :focus-within')) {
        card.classList.add('winter-diary-card-gallery-visible');
      }
    }, 420);
  };

  const setGallery = open => {
    card.classList.toggle('winter-diary-card-gallery-visible', open);
    if (toggle && mobilePreview.matches) {
      toggle.textContent = open ? '收起照片' : '预览照片';
      toggle.setAttribute('aria-expanded', String(open));
      gallery.inert = !open || stage.hasAttribute('aria-hidden');
    }
  };

  const hideGallery = () => {
    window.clearTimeout(previewTimer);
    setGallery(false);
  };

  const toggleMobileGallery = open => {
    if (!canPreview()) return;
    claimMobilePreview(stage, open);
    setGallery(open);
  };

  const closeLightbox = () => {
    lightbox.hidden = true;
    card.classList.remove('winter-diary-card-image-open');
    lightboxHome.insertBefore(lightbox, lightboxNext);
    if (activeImage) {
      const focusTarget = mobilePreview.matches && gallery.inert ? toggle : activeImage;
      focusTarget?.focus({ preventScroll: true });
    }
    activeImage = null;
  };

  const openLightbox = image => {
    activeImage = image;
    lightboxImage.src = image.currentSrc || image.src;
    lightboxImage.alt = image.alt;
    card.classList.add('winter-diary-card-image-open');
    document.body.append(lightbox);
    lightbox.hidden = false;
    lightboxClose.focus();
  };

  registerMobilePreview(stage, { start: () => setGallery(true), stop: hideGallery });
  if (toggle) {
    toggle.addEventListener('click', () => {
      if (mobilePreview.matches) toggleMobileGallery(!card.classList.contains('winter-diary-card-gallery-visible'));
    });
    const syncGallery = () => {
      if (mobilePreview.matches) setGallery(card.classList.contains('winter-diary-card-gallery-visible'));
      else gallery.inert = stage.hasAttribute('aria-hidden');
    };
    mobilePreview.addEventListener('change', syncGallery);
    stage.addEventListener('railchange', syncGallery);
    syncGallery();
  }
  stage.addEventListener('railstop', hideGallery);
  stage.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || !matchMedia('(any-hover: hover)').matches) return;
    showGallery();
  });
  stage.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') hideGallery();
  });
  // A tap can blur a focused photo before the click is dispatched.
  stage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') {
      touchStartedOpen = card.classList.contains('winter-diary-card-gallery-visible');
    }
  });
  stage.addEventListener('click', event => {
    if (event.target.closest('button,img') || event.pointerType !== 'touch') return;
    window.clearTimeout(previewTimer);
    if (mobilePreview.matches) toggleMobileGallery(!touchStartedOpen);
    else if (touchStartedOpen) hideGallery();
    else card.classList.add('winter-diary-card-gallery-visible');
  });
  stage.addEventListener('focusin', event => {
    if (!mobilePreview.matches && event.target.matches(':focus-visible')) showGallery();
  });
  stage.addEventListener('focusout', event => {
    if (!mobilePreview.matches && !stage.contains(event.relatedTarget) && lightbox.hidden) hideGallery();
  });

  gallery.querySelectorAll('img').forEach(image => {
    image.addEventListener('click', event => {
      event.stopPropagation();
      openLightbox(image);
    });
    image.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      openLightbox(image);
    });
  });

  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', event => {
    if (event.target === lightbox) closeLightbox();
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !lightbox.hidden) closeLightbox();
  });
}
